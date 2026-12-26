/**
 * 通知の種類と受信設定。クライアント（お知らせ受信設定ページ）とサーバーの両方で使う。
 *
 * 受信設定は Privy ユーザーの custom_metadata に保存する（専用の DB は持たない）。
 * metadata の値は string / number / boolean しか入れられないため、種類ごとに 1 キー使う。
 */
export const NOTIFICATION_KINDS = [
  "for-received",
  "osusowake-added",
  "account-approved",
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

/**
 * 実際に送っている通知。お知らせ受信設定ページにはこれだけを出す。
 * おすそ分けの通知は、全員に送ると Resend の無料枠（1 日 100 通）に達しうるため停止中。
 * 再開の手順は docs/email-notifications.md
 */
export const ACTIVE_NOTIFICATION_KINDS: readonly NotificationKind[] = [
  "for-received",
  "account-approved",
];

export type NotificationSettings = Record<NotificationKind, boolean>;

export const NOTIFICATION_LABELS: Record<NotificationKind, string> = {
  "for-received": "FoRを受け取ったとき",
  "osusowake-added": "新しいおすそ分けが追加されたとき",
  "account-approved": "ユーザー情報の確認が完了したとき",
};

const METADATA_KEYS: Record<NotificationKind, string> = {
  "for-received": "mail_for_received",
  "osusowake-added": "mail_osusowake_added",
  "account-approved": "mail_account_approved",
};

type Metadata = Record<string, string | number | boolean>;

export function isNotificationKind(value: unknown): value is NotificationKind {
  return NOTIFICATION_KINDS.some((kind) => kind === value);
}

/** 初期設定は「受け取る」。明示的に false が保存されているときだけ停止とみなす */
export function readSettings(
  metadata: Metadata | undefined,
): NotificationSettings {
  return Object.fromEntries(
    NOTIFICATION_KINDS.map((kind) => [
      kind,
      metadata?.[METADATA_KEYS[kind]] !== false,
    ]),
  ) as NotificationSettings;
}

/** Privy の書き込みは全体の置き換えなので、ほかのキーを残した完成形を返す */
export function withSetting(
  metadata: Metadata | undefined,
  kind: NotificationKind,
  enabled: boolean,
): Metadata {
  return { ...metadata, [METADATA_KEYS[kind]]: enabled };
}
