import { redirect } from "react-router";
import { updateSetting } from "~/lib/mail/privy.server";
import { verifyUnsubscribeToken } from "~/lib/mail/unsubscribe.server";
import type { Route } from "./+types/api.notifications.unsubscribe";

/**
 * GET では停止しない。メールのリンクを自動で開くセキュリティ製品があり、
 * 本人の操作なしに停止されてしまうため、設定ページへ案内するだけにする。
 */
export function loader(_args: Route.LoaderArgs) {
  return redirect("/settings/notifications");
}

/** ワンクリック配信停止（RFC 8058）。Gmail などがユーザーの操作を受けて POST する */
export async function action({ request }: Route.ActionArgs) {
  const secret = process.env.UNSUBSCRIBE_SECRET;
  if (!secret) return new Response(null, { status: 503 });

  const token = new URL(request.url).searchParams.get("token") ?? "";
  const target = verifyUnsubscribeToken(token, secret);
  if (!target) return new Response(null, { status: 400 });

  try {
    // 退会済みで見つからない場合も、もう届かないので成功として扱う
    await updateSetting(target.userId, target.kind, false);
    return new Response(null, { status: 200 });
  } catch {
    console.error("[mail] failed to unsubscribe", target.kind);
    return new Response(null, { status: 500 });
  }
}
