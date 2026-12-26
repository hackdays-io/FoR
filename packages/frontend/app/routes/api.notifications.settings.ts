import { z } from "zod";
import {
  NOTIFICATION_KINDS,
  type NotificationSettings,
} from "~/lib/mail/kinds";
import {
  authenticate,
  getUserById,
  isPrivyConfigured,
  updateSetting,
} from "~/lib/mail/privy.server";
import type { Route } from "./+types/api.notifications.settings";

export interface NotificationSettingsResponse {
  /** 送信先があるか。アドレスそのものは返さない */
  hasEmail: boolean;
  settings: NotificationSettings;
}

const updateSchema = z.object({
  kind: z.enum(NOTIFICATION_KINDS),
  enabled: z.boolean(),
});

/** ログイン中のユーザー自身の受信設定を返す */
export async function loader({ request }: Route.LoaderArgs) {
  if (!isPrivyConfigured()) return new Response(null, { status: 503 });
  const userId = await authenticate(request);
  if (!userId) return new Response(null, { status: 401 });

  const user = await getUserById(userId).catch(() => null);
  if (!user) return new Response(null, { status: 502 });
  return Response.json({
    hasEmail: user.email !== null,
    settings: user.settings,
  } satisfies NotificationSettingsResponse);
}

/** ログイン中のユーザー自身の受信設定を 1 種類だけ変更する */
export async function action({ request }: Route.ActionArgs) {
  if (!isPrivyConfigured()) return new Response(null, { status: 503 });
  const userId = await authenticate(request);
  if (!userId) return new Response(null, { status: 401 });

  const body = updateSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });

  const settings = await updateSetting(
    userId,
    body.data.kind,
    body.data.enabled,
  ).catch(() => null);
  if (!settings) return new Response(null, { status: 502 });
  return Response.json({ settings });
}
