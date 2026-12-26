import { getMailConfig, isSameSecret } from "~/lib/mail/config.server";
import { notifyOsusowakeAdded } from "~/lib/mail/notify.server";
import { jstDayRange, previousJstDate } from "~/lib/mail/schedule";
import type { Route } from "./+types/api.cron.osusowake";

/**
 * 前日（JST）に追加されたおすそ分けをメールで知らせる。Vercel Cron から毎朝呼ぶ想定。
 * 現在は送信数の上限のため停止中で、cron を登録していない（docs/email-notifications.md）。
 * 途中で失敗した日は `?date=YYYY-MM-DD` を付けて手動で再実行できる。
 */
export async function loader({ request }: Route.LoaderArgs) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !getMailConfig()) {
    return Response.json({ error: "not configured" }, { status: 503 });
  }
  if (!isSameSecret(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const date =
    new URL(request.url).searchParams.get("date") ??
    previousJstDate(Date.now());
  if (!jstDayRange(date)) {
    return Response.json({ error: "invalid date" }, { status: 400 });
  }

  try {
    const summary = await notifyOsusowakeAdded(date);
    console.info("[mail] osusowake notification", JSON.stringify(summary));
    return Response.json(summary, { status: summary.failed > 0 ? 500 : 200 });
  } catch (error) {
    console.error(
      "[mail] osusowake notification failed",
      error instanceof Error ? error.name : "unknown",
    );
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
