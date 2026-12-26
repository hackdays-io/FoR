/** おすそわけ登録用 Google フォーム（事前入力なし） */
const DEFAULT_FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSeUg3d6iKyhSu713SwBV1pkxKUT-YdTP1qlzJv9b-Jj4xJTwA/viewform";

/**
 * おすそわけ登録フォームの URL を組み立てる。
 *
 * template 内の {recipient} を「支払先」（ENS ラベルまたはウォレットアドレス）に
 * 置き換える。template が未設定、または支払先が未確定なら事前入力なしの URL を返す。
 */
export function buildOsusowakeFormUrl(
  template: string | undefined,
  recipient: string | undefined | null,
): string {
  if (!template || !recipient) return DEFAULT_FORM_URL;
  return template.replaceAll("{recipient}", () =>
    encodeURIComponent(recipient),
  );
}
