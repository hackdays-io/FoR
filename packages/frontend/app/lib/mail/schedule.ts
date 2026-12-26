/** Resend の idempotency key が有効な期間。これより古い出来事は二重送信を防げない */
export const MAX_EVENT_AGE_MS = 24 * 60 * 60 * 1000;

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 通知してよい新しさか。
 * サブグラフを再デプロイすると過去の全取引が Webhook で流れてくる可能性があるため、
 * 古い出来事は送らない。
 */
export function isRecentEvent(timestampSec: number, nowMs: number): boolean {
  return nowMs - timestampSec * 1000 < MAX_EVENT_AGE_MS;
}

/** nowMs の前日（JST）を YYYY-MM-DD で返す */
export function previousJstDate(nowMs: number): string {
  return new Date(nowMs + JST_OFFSET_MS - DAY_MS).toISOString().slice(0, 10);
}

/** JST の 1 日を [start, end) の UNIX ミリ秒で返す。不正な日付なら null */
export function jstDayRange(
  date: string,
): { startMs: number; endMs: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const utc = Date.parse(`${date}T00:00:00Z`);
  // 2026-02-30 のような存在しない日付は、書き戻すと別の日になるか NaN になる
  if (Number.isNaN(utc) || new Date(utc).toISOString().slice(0, 10) !== date) {
    return null;
  }
  const startMs = utc - JST_OFFSET_MS;
  return { startMs, endMs: startMs + DAY_MS };
}
