import { createHmac } from "node:crypto";
import { getAppUrl, isSameSecret } from "./config.server";
import { isNotificationKind, type NotificationKind } from "./kinds";

/**
 * ワンクリック配信停止（RFC 8058）の URL に載せる署名付きトークン。
 * 受信者はログインせずに停止できる必要があるため、署名だけで本人の操作とみなす。
 * できることは「その人の、その種類の通知を止める」だけに限っている。
 */

function sign(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createUnsubscribeToken(
  userId: string,
  kind: NotificationKind,
  secret: string,
): string {
  const payload = Buffer.from(`${kind}|${userId}`, "utf8").toString(
    "base64url",
  );
  return `${payload}.${sign(payload, secret)}`;
}

export function verifyUnsubscribeToken(
  token: string,
  secret: string,
): { userId: string; kind: NotificationKind } | null {
  const [payload, signature, ...rest] = token.split(".");
  if (!payload || !signature || rest.length > 0) return null;
  if (!isSameSecret(signature, sign(payload, secret))) return null;

  const decoded = Buffer.from(payload, "base64url").toString("utf8");
  const separator = decoded.indexOf("|");
  const kind = decoded.slice(0, separator);
  const userId = decoded.slice(separator + 1);
  if (separator < 0 || !userId || !isNotificationKind(kind)) return null;
  return { userId, kind };
}

export function unsubscribeUrl(token: string): string {
  const url = new URL("api/notifications/unsubscribe", getAppUrl());
  url.searchParams.set("token", token);
  return url.toString();
}
