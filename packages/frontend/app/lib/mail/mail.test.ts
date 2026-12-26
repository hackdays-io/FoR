import { describe, expect, it } from "vitest";
import { isSameSecret } from "./config.server";
import { readSettings, withSetting } from "./kinds";
import { toMailUser } from "./privy.server";
import { renderMail } from "./render";
import { isRecentEvent, jstDayRange, previousJstDate } from "./schedule";
import { accountApprovedMail } from "./templates/account-approved";
import { forReceivedMail } from "./templates/for-received";
import { osusowakeAddedMail } from "./templates/osusowake-added";
import {
  createUnsubscribeToken,
  verifyUnsubscribeToken,
} from "./unsubscribe.server";

const appUrl = "https://wallet.forforest.app/";
const settingsUrl = `${appUrl}settings/notifications`;

describe("受信設定", () => {
  it("未設定なら受け取る", () => {
    expect(readSettings(undefined)).toEqual({
      "for-received": true,
      "osusowake-added": true,
      "account-approved": true,
    });
  });

  it("1 種類だけ止め、metadata のほかのキーを残す", () => {
    const metadata = withSetting({ other: "x" }, "for-received", false);
    expect(metadata.other).toBe("x");
    expect(readSettings(metadata)).toEqual({
      "for-received": false,
      "osusowake-added": true,
      "account-approved": true,
    });
  });
});

describe("toMailUser", () => {
  const base = {
    first_verified_at: null,
    latest_verified_at: null,
    verified_at: 0,
  };
  const wallet = {
    ...base,
    type: "wallet" as const,
    chain_type: "ethereum" as const,
    wallet_client: "unknown" as const,
    address: "0xAB",
  };

  it("Google のアドレスを使い、スマートウォレットを先頭に並べる", () => {
    const user = toMailUser({
      id: "did:privy:1",
      linked_accounts: [
        wallet,
        {
          ...base,
          type: "google_oauth",
          email: "g@example.com",
          name: null,
          subject: "1",
        },
        {
          ...base,
          type: "smart_wallet",
          smart_wallet_type: "kernel",
          address: "0xCD",
        },
      ],
    });
    expect(user.email).toBe("g@example.com");
    expect(user.addresses).toEqual(["0xcd", "0xab"]);
  });

  it("wallet だけのユーザーはメールアドレスなし", () => {
    expect(
      toMailUser({ id: "did:privy:2", linked_accounts: [wallet] }).email,
    ).toBeNull();
  });
});

describe("配信停止トークン", () => {
  const token = createUnsubscribeToken("did:privy:1", "for-received", "secret");

  it("検証すると元の内容に戻る", () => {
    expect(verifyUnsubscribeToken(token, "secret")).toEqual({
      userId: "did:privy:1",
      kind: "for-received",
    });
  });

  it("鍵違い・別ユーザーへの差し替え・壊れた値を拒否する", () => {
    const other = createUnsubscribeToken("did:privy:2", "for-received", "x");
    const forged = `${other.split(".")[0]}.${token.split(".")[1]}`;
    expect(verifyUnsubscribeToken(token, "other")).toBeNull();
    expect(verifyUnsubscribeToken(forged, "secret")).toBeNull();
    expect(verifyUnsubscribeToken("", "secret")).toBeNull();
    expect(verifyUnsubscribeToken("a.b.c", "secret")).toBeNull();
  });
});

it("isSameSecret は空の値を一致とみなさない", () => {
  expect(isSameSecret("a", "a")).toBe(true);
  expect(isSameSecret("a", "ab")).toBe(false);
  expect(isSameSecret("", "")).toBe(false);
  expect(isSameSecret(null, undefined)).toBe(false);
});

describe("日時", () => {
  it("cron が動く 8 時台（JST）はどの時刻でも前日になる", () => {
    expect(previousJstDate(Date.parse("2026-12-25T23:00:00Z"))).toBe(
      "2026-12-25",
    );
    expect(previousJstDate(Date.parse("2026-12-25T23:59:59Z"))).toBe(
      "2026-12-25",
    );
  });

  it("JST の 1 日を範囲にする", () => {
    expect(jstDayRange("2026-12-25")).toEqual({
      startMs: Date.parse("2026-12-24T15:00:00Z"),
      endMs: Date.parse("2026-12-25T15:00:00Z"),
    });
    expect(jstDayRange("2026-02-30")).toBeNull();
    expect(jstDayRange("2026-13-01")).toBeNull();
    expect(jstDayRange("yesterday")).toBeNull();
  });

  it("24 時間より前の出来事は通知しない", () => {
    const now = Date.parse("2026-12-26T00:00:00Z");
    expect(isRecentEvent(now / 1000 - 60, now)).toBe(true);
    expect(isRecentEvent(now / 1000 - 24 * 60 * 60, now)).toBe(false);
  });
});

describe("メールの文面", () => {
  it("FoR の受け取り", () => {
    const mail = renderMail(
      forReceivedMail({
        userName: "みどり",
        senderName: "あおい",
        amount: "1,000",
        receivedAt: "2026/12/26 12:30",
        appUrl,
      }),
      settingsUrl,
    );
    expect(mail.subject).toBe("FoRを受け取りました！｜FoR");
    expect(mail.text).toMatchInlineSnapshot(`
      "みどり さん

      あおい さんからFoRが届きました！

      受け取ったFoR：1,000 FoR
      送信者：あおい
      受け取り日時：2026/12/26 12:30

      受け取ったFoRや取引履歴は、FoRのアプリからご確認いただけます。

      ▼ FoRを確認する
      https://wallet.forforest.app/

      FoRを通じて、人と人、人と森とのつながりが広がっていきますように。

      FoR 運営チーム

      ――――――――――

      FoR - For Forest. For Planet. For Us -
      つかえばつかうほど、森が豊かになる。
      人と人、人と森とのつながりを育むリジェネラティブコイン。

      本メールはFoRから自動配信されています。
      お問い合わせ：https://forms.gle/m6CHcTvQYE1sBs1J8

      本メールの受け取りを停止する際は、メール配信設定にて変更可能です。
      メール配信設定：https://wallet.forforest.app/settings/notifications"
    `);
  });

  it("ユーザー情報の確認完了", () => {
    const content = accountApprovedMail({ userName: "みどり", appUrl });
    expect(content.subject).toBe("ユーザー情報の確認が完了しました｜FoR");
    expect(renderMail(content, settingsUrl).text).toContain(
      "▼ FoR利用ガイド\nhttps://drive.google.com/",
    );
  });

  it("おすそ分けは複数を 1 通にまとめ、提供者が空なら省き、長い概要は切り詰める", () => {
    const { text } = renderMail(
      osusowakeAddedMail({
        userName: "みどり",
        items: [
          {
            title: "ゆず",
            providerName: "あおい",
            amount: "50",
            description: "あ".repeat(300),
          },
          { title: "薪割り", providerName: null, amount: "3", description: "" },
        ],
        appUrl,
      }),
      settingsUrl,
    );
    expect(text).toContain("■ ゆず\n\n提供者：あおい\n必要なFoR：50 FoR");
    expect(text).toContain("■ 薪割り\n\n必要なFoR：3 FoR");
    expect(text).toContain(`${"あ".repeat(200)}…`);
    expect(text).not.toContain("あ".repeat(201));
  });

  it("HTML 版にも配信設定リンクが入り、ユーザー入力はエスケープされる", () => {
    const { html } = renderMail(
      accountApprovedMail({ userName: "<img src=x>", appUrl }),
      settingsUrl,
    );
    expect(html).toContain("&lt;img src=x&gt; さん");
    expect(html).not.toContain("<img");
    expect(html).toContain(`href="${settingsUrl}"`);
  });
});
