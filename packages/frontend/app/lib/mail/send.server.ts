import { Resend } from "resend";
import { getMailConfig, getSettingsUrl } from "./config.server";
import type { MailContent } from "./content";
import type { NotificationKind } from "./kinds";
import type { MailUser } from "./privy.server";
import { renderMail } from "./render";
import { createUnsubscribeToken, unsubscribeUrl } from "./unsubscribe.server";

/** Resend のエラー。宛先が混ざりうるので message は持たず、コードだけを伝える */
export class MailSendError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`Failed to send mail: ${code}`);
    this.name = "MailSendError";
    this.code = code;
  }

  /** 送信数の上限。その日（月）は続けても送れない */
  get isQuotaExceeded(): boolean {
    return (
      this.code === "daily_quota_exceeded" ||
      this.code === "monthly_quota_exceeded"
    );
  }
}

export type SendResult = "sent" | "no_email" | "opted_out";

/**
 * 1 人に 1 通送る。送信サービスに触れるのはこのファイルだけ。
 *
 * 同じ eventKey の通知は Resend の idempotency key により 24 時間は 1 通しか届かない。
 * Webhook の再送や cron の再実行があっても、呼び出し側で送信済みかどうかを覚えずに済む。
 */
export async function sendNotification(params: {
  user: MailUser;
  kind: NotificationKind;
  /** 通知のもとになった出来事を一意に表すキー */
  eventKey: string;
  content: MailContent;
}): Promise<SendResult> {
  const { user, kind, eventKey, content } = params;
  if (!user.email) return "no_email";
  if (!user.settings[kind]) return "opted_out";

  const config = getMailConfig();
  if (!config) throw new MailSendError("not_configured");

  const mail = renderMail(content, getSettingsUrl());
  const token = createUnsubscribeToken(user.id, kind, config.unsubscribeSecret);

  const { error } = await new Resend(config.resendApiKey).emails.send(
    {
      from: config.from,
      to: user.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl(token)}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    },
    { idempotencyKey: `${kind}/${eventKey}/${user.id}` },
  );

  // 同じキーで中身だけ違う = 送信後に表示名などが変わった状態での再送。もう届いている
  if (error && error.name !== "invalid_idempotent_request") {
    throw new MailSendError(error.name);
  }
  return "sent";
}
