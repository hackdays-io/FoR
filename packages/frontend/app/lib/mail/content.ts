/**
 * メール 1 通の中身。
 *
 * 文面は templates/ にこの形で 1 度だけ書き、HTML 版とテキスト版の両方を
 * ここから組み立てる（片方だけ直し忘れて文面がずれるのを防ぐため）。
 */
export type MailBlock =
  /** 段落。改行はそのまま反映される */
  | { type: "text"; text: string }
  | { type: "heading"; text: string }
  /** 「ラベル：値」の一覧 */
  | { type: "details"; items: { label: string; value: string }[] }
  /** 「▼ ラベル」+ URL */
  | { type: "link"; label: string; url: string };

export interface MailContent {
  subject: string;
  blocks: MailBlock[];
}

export const TEAM_SIGNATURE = "FoR 運営チーム";

export const FOOTER = {
  title: "FoR - For Forest. For Planet. For Us -",
  tagline:
    "つかえばつかうほど、森が豊かになる。\n人と人、人と森とのつながりを育むリジェネラティブコイン。",
  automated: "本メールはFoRから自動配信されています。",
  contactLabel: "お問い合わせ",
  contactUrl: "https://forms.gle/m6CHcTvQYE1sBs1J8",
  unsubscribe:
    "本メールの受け取りを停止する際は、メール配信設定にて変更可能です。",
  settingsLabel: "メール配信設定",
} as const;
