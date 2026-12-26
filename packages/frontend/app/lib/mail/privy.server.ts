import { NotFoundError, PrivyClient, type User } from "@privy-io/node";
import { getAddress } from "viem";
import {
  type NotificationKind,
  type NotificationSettings,
  readSettings,
  withSetting,
} from "./kinds";

/**
 * Privy ユーザーのうち通知に必要な部分だけを取り出した形。
 * email は個人情報なので、ログやクライアントへのレスポンスに含めないこと。
 */
export interface MailUser {
  id: string;
  /** メール / Google 登録がなければ null（wallet だけでログインしている人） */
  email: string | null;
  /** アプリ内で使われうるアドレス（小文字）。スマートウォレットが先頭 */
  addresses: string[];
  settings: NotificationSettings;
}

let cached: { appId: string; appSecret: string; client: PrivyClient } | null =
  null;

export function isPrivyConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_PRIVY_APP_ID && process.env.PRIVY_APP_SECRET,
  );
}

function getClient(): PrivyClient {
  const appId = import.meta.env.VITE_PRIVY_APP_ID;
  const appSecret = process.env.PRIVY_APP_SECRET;
  if (!appId || !appSecret) {
    throw new Error("VITE_PRIVY_APP_ID / PRIVY_APP_SECRET is not set");
  }
  if (!cached || cached.appId !== appId || cached.appSecret !== appSecret) {
    cached = {
      appId,
      appSecret,
      client: new PrivyClient({ appId, appSecret }),
    };
  }
  return cached.client;
}

export function toMailUser(
  user: Pick<User, "id" | "linked_accounts" | "custom_metadata">,
): MailUser {
  let email: string | null = null;
  let googleEmail: string | null = null;
  const smartWallets: string[] = [];
  const wallets: string[] = [];

  for (const account of user.linked_accounts) {
    if (account.type === "email") email ??= account.address;
    else if (account.type === "google_oauth") googleEmail ??= account.email;
    else if (account.type === "smart_wallet") {
      smartWallets.push(account.address.toLowerCase());
    } else if (account.type === "wallet" && account.chain_type === "ethereum") {
      wallets.push(account.address.toLowerCase());
    }
  }

  return {
    id: user.id,
    email: email ?? googleEmail,
    addresses: [...smartWallets, ...wallets],
    settings: readSettings(user.custom_metadata),
  };
}

async function orNull<T>(promise: PromiseLike<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    if (error instanceof NotFoundError) return null;
    throw error;
  }
}

/**
 * オンチェーンのアドレスから Privy ユーザーを引く。
 * メール / Google ユーザーは Smart Wallet のアドレスで取引するため、先にそちらを探す。
 */
export async function findUserByAddress(
  address: string,
): Promise<MailUser | null> {
  const users = getClient().users();
  const checksummed = getAddress(address);
  const user =
    (await orNull(users.getBySmartWalletAddress({ address: checksummed }))) ??
    (await orNull(users.getByWalletAddress({ address: checksummed })));
  return user ? toMailUser(user) : null;
}

export async function listUsersWithEmail(): Promise<MailUser[]> {
  const result: MailUser[] = [];
  for await (const user of getClient().users().list()) {
    const mailUser = toMailUser(user);
    if (mailUser.email) result.push(mailUser);
  }
  return result;
}

export async function getUserById(userId: string): Promise<MailUser | null> {
  const user = await orNull(getClient().users()._get(userId));
  return user ? toMailUser(user) : null;
}

export async function updateSetting(
  userId: string,
  kind: NotificationKind,
  enabled: boolean,
): Promise<NotificationSettings | null> {
  const users = getClient().users();
  const user = await orNull(users._get(userId));
  if (!user) return null;
  const updated = await users.setCustomMetadata(userId, {
    custom_metadata: withSetting(user.custom_metadata, kind, enabled),
  });
  return readSettings(updated.custom_metadata);
}

/** `Authorization: Bearer <Privy のアクセストークン>` を検証し、ユーザー ID を返す */
export async function authenticate(request: Request): Promise<string | null> {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  try {
    const claims = await getClient().utils().auth().verifyAccessToken(token);
    return claims.user_id;
  } catch {
    return null;
  }
}
