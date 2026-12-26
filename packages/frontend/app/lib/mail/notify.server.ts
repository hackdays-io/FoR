import { isAddress } from "viem";
import { GET_ALLOWED_USER } from "~/graphql/notification-queries";
import { formatAmount } from "~/lib/format";
import { foldLabel } from "~/lib/label";
import { formatJst, shortAddress, toDecimal } from "~/lib/mcp/core/present";
import { resolveProfiles } from "~/lib/mcp/core/profiles.server";
import { querySubgraph } from "~/lib/mcp/core/subgraph.server";
import { fetchTransfers } from "~/lib/mcp/core/transfers.server";
import { listAllNames, type NameProfile } from "~/lib/namespace.server";
import { loadOsusowakeItems } from "~/lib/osusowake.server";
import { getAppUrl } from "./config.server";
import { findUserByAddress, listUsersWithEmail } from "./privy.server";
import { isRecentEvent, jstDayRange } from "./schedule";
import {
  MailSendError,
  type SendResult,
  sendNotification,
} from "./send.server";
import { accountApprovedMail } from "./templates/account-approved";
import { forReceivedMail } from "./templates/for-received";
import { osusowakeAddedMail } from "./templates/osusowake-added";

export type NotifyResult =
  | SendResult
  /** サブグラフにまだ見えない。時間をおいて再試行してほしい */
  | "not_found"
  /** 通知の対象ではない（古い・自分宛て・allowlist から外れた、など） */
  | "skipped"
  /** Privy に該当ユーザーがいない（基金ウォレットなど） */
  | "no_user";

async function displayNames(addresses: string[]): Promise<string[]> {
  const profiles = await resolveProfiles(addresses);
  return addresses.map(
    (address) =>
      profiles.get(address.toLowerCase())?.display_name ??
      shortAddress(address),
  );
}

/**
 * FoR の受け取り通知。
 * Webhook の中身は信用せず、id だけを受け取ってサブグラフから読み直す。
 */
export async function notifyForReceived(
  transferId: string,
): Promise<NotifyResult> {
  const [transfer] = await fetchTransfers({
    where: { id: transferId },
    first: 1,
  });
  if (!transfer) return "not_found";

  const timestamp = Number(transfer.timestamp);
  if (!isRecentEvent(timestamp, Date.now())) return "skipped";
  if (transfer.from.id === transfer.to.id) return "skipped";

  const user = await findUserByAddress(transfer.to.id);
  if (!user) return "no_user";

  const [userName, senderName] = await displayNames([
    transfer.to.id,
    transfer.from.id,
  ]);
  return sendNotification({
    user,
    kind: "for-received",
    eventKey: transfer.id,
    content: forReceivedMail({
      userName,
      senderName,
      amount: formatAmount(toDecimal(transfer.recipientAmount)),
      receivedAt: formatJst(timestamp),
      appUrl: getAppUrl(),
    }),
  });
}

/** 運営が allowlist に登録した（= ユーザー情報の確認が完了した）ときの通知 */
export async function notifyAccountApproved(
  address: string,
): Promise<NotifyResult> {
  const { allowedUser } = await querySubgraph(GET_ALLOWED_USER, {
    id: address.toLowerCase(),
  });
  if (!allowedUser) return "not_found";
  if (!allowedUser.isAllowed) return "skipped";
  if (!isRecentEvent(Number(allowedUser.updatedAtTimestamp), Date.now())) {
    return "skipped";
  }

  const user = await findUserByAddress(allowedUser.id);
  if (!user) return "no_user";

  const [userName] = await displayNames([allowedUser.id]);
  return sendNotification({
    user,
    kind: "account-approved",
    eventKey: `${allowedUser.id}-${allowedUser.updatedAtTimestamp}`,
    content: accountApprovedMail({ userName, appUrl: getAppUrl() }),
  });
}

/** Resend の上限（毎秒 10 リクエスト）を、ほかの通知の分を残して守る */
const SEND_INTERVAL_MS = 200;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface OsusowakeSummary {
  date: string;
  items: number;
  recipients: number;
  sent: number;
  optedOut: number;
  failed: number;
  /** 送信数の上限に達して途中で打ち切ったか */
  quotaExceeded: boolean;
}

function nameOf(profile: NameProfile): string {
  return profile.text_records?.display?.trim() || profile.name;
}

/**
 * 指定日（JST）に追加されたおすそ分けを、1 人 1 通にまとめて全員に知らせる。
 *
 * 対象はプロフィール作成済みのユーザーだけにする。アプリでは
 * 「プロフィールがある = 利用規約・プライバシーポリシーに同意済み」とみなしているため。
 */
export async function notifyOsusowakeAdded(
  date: string,
): Promise<OsusowakeSummary> {
  const range = jstDayRange(date);
  if (!range) throw new Error(`Invalid date: ${date}`);

  const allItems = await loadOsusowakeItems();
  // シートの取得に失敗しても空配列が返る。「新着なし」と取り違えて黙って飛ばさない
  if (allItems.length === 0) throw new Error("No osusowake items loaded");

  const items = allItems.filter(
    ({ createdAtMs }) =>
      createdAtMs !== null &&
      createdAtMs >= range.startMs &&
      createdAtMs < range.endMs,
  );
  const summary: OsusowakeSummary = {
    date,
    items: items.length,
    recipients: 0,
    sent: 0,
    optedOut: 0,
    failed: 0,
    quotaExceeded: false,
  };
  if (items.length === 0) return summary;

  const [{ profiles }, users] = await Promise.all([
    listAllNames(),
    listUsersWithEmail(),
  ]);
  const nameByAddress = new Map<string, string>();
  const nameByLabel = new Map<string, string>();
  for (const profile of profiles) {
    const address = profile.address.toLowerCase();
    if (address && !nameByAddress.has(address)) {
      nameByAddress.set(address, nameOf(profile));
    }
    nameByLabel.set(foldLabel(profile.name), nameOf(profile));
  }

  /** 「支払先」はラベルでもアドレスでも入力できる */
  const providerName = (recipient: string): string | null => {
    if (!recipient) return null;
    if (isAddress(recipient)) {
      return (
        nameByAddress.get(recipient.toLowerCase()) ?? shortAddress(recipient)
      );
    }
    return nameByLabel.get(foldLabel(recipient)) ?? recipient;
  };
  const mailItems = items.map((item) => ({
    title: item.title,
    providerName: providerName(item.recipient),
    amount: formatAmount(item.amount),
    description: item.description,
  }));

  for (const user of users) {
    const address = user.addresses.find((a) => nameByAddress.has(a));
    const userName = address && nameByAddress.get(address);
    if (!userName) continue;
    summary.recipients += 1;

    try {
      const result = await sendNotification({
        user,
        kind: "osusowake-added",
        eventKey: date,
        content: osusowakeAddedMail({
          userName,
          items: mailItems,
          appUrl: getAppUrl(),
        }),
      });
      if (result === "sent") {
        summary.sent += 1;
        await sleep(SEND_INTERVAL_MS);
      } else {
        summary.optedOut += 1;
      }
    } catch (error) {
      // 1 人の失敗でほかの人への送信を止めない
      summary.failed += 1;
      if (error instanceof MailSendError && error.isQuotaExceeded) {
        summary.quotaExceeded = true;
        break;
      }
      console.error(
        "[mail] failed to send osusowake notification",
        error instanceof MailSendError ? error.code : "unexpected error",
      );
    }
  }
  return summary;
}
