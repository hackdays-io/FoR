import { z } from "zod";
import { getMailConfig, isSameSecret } from "~/lib/mail/config.server";
import {
  type NotifyResult,
  notifyAccountApproved,
  notifyForReceived,
} from "~/lib/mail/notify.server";
import { MailSendError } from "~/lib/mail/send.server";
import type { Route } from "./+types/api.webhooks.goldsky";

const payloadSchema = z.object({
  op: z.enum(["INSERT", "UPDATE", "DELETE"]),
  entity: z.string(),
  data: z.object({ new: z.object({ id: z.string().min(1) }).nullable() }),
});

/** Goldsky 側の表記（TransferViaRouter / transfer_via_router）の違いを吸収する */
const HANDLERS: Record<string, (id: string) => Promise<NotifyResult>> = {
  transferviarouter: notifyForReceived,
  alloweduser: notifyAccountApproved,
};

/**
 * Goldsky のサブグラフ Webhook を受けてメール通知を送る。
 * 2xx 以外を返すと Goldsky が再送する。二重送信は送信側の idempotency key で防ぐ。
 */
export async function action({ request }: Route.ActionArgs) {
  const secret = process.env.GOLDSKY_WEBHOOK_SECRET;
  if (!secret || !getMailConfig()) {
    return Response.json({ error: "not configured" }, { status: 503 });
  }
  if (!isSameSecret(request.headers.get("goldsky-webhook-secret"), secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const payload = payloadSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!payload.success) {
    return Response.json({ error: "invalid payload" }, { status: 400 });
  }
  const { op, entity, data } = payload.data;
  const handler = HANDLERS[entity.replaceAll("_", "").toLowerCase()];
  if (op === "DELETE" || !data.new || !handler) {
    return Response.json({ result: "ignored" });
  }

  try {
    const result = await handler(data.new.id);
    return Response.json(
      { result },
      { status: result === "not_found" ? 503 : 200 },
    );
  } catch (error) {
    // エラーの詳細には宛先が含まれうるため、種類だけを残す
    console.error(
      "[mail] webhook failed",
      entity,
      data.new.id,
      error instanceof MailSendError
        ? error.code
        : error instanceof Error
          ? error.name
          : "unknown",
    );
    return Response.json({ error: "failed" }, { status: 500 });
  }
}
