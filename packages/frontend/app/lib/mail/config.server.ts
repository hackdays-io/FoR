import { createHash, timingSafeEqual } from "node:crypto";

const DEFAULT_APP_URL = "https://wallet.forforest.app/";

export interface MailConfig {
  resendApiKey: string;
  from: string;
  unsubscribeSecret: string;
}

/**
 * メール送信に必要な環境変数。1 つでも欠けていれば null（= メール通知は無効）。
 * 配信停止できないメールを送らないよう、署名用の鍵も必須にしている。
 */
export function getMailConfig(): MailConfig | null {
  const resendApiKey = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  const unsubscribeSecret = process.env.UNSUBSCRIBE_SECRET;
  if (!resendApiKey || !from || !unsubscribeSecret) return null;
  if (!process.env.PRIVY_APP_SECRET) return null;
  return { resendApiKey, from, unsubscribeSecret };
}

/** メール内のリンクに使うアプリの URL（末尾スラッシュ付き） */
export function getAppUrl(): string {
  const url = process.env.APP_URL || DEFAULT_APP_URL;
  return url.endsWith("/") ? url : `${url}/`;
}

export function getSettingsUrl(): string {
  return new URL("settings/notifications", getAppUrl()).toString();
}

/** 長さの違いも含めてタイミング差を出さずに比較する。どちらかが空なら常に false */
export function isSameSecret(
  actual: string | null | undefined,
  expected: string | undefined,
): boolean {
  if (!actual || !expected) return false;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(actual), digest(expected));
}
