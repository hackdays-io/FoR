import { CURRENCY_LABEL } from "~/lib/currency";
import type { MailContent } from "../content";

export interface ForReceivedParams {
  userName: string;
  senderName: string;
  /** 表示用に整形済みの数量 */
  amount: string;
  /** 表示用に整形済みの日時（JST） */
  receivedAt: string;
  appUrl: string;
}

export function forReceivedMail(params: ForReceivedParams): MailContent {
  return {
    subject: "FoRを受け取りました！｜FoR",
    blocks: [
      { type: "text", text: `${params.userName} さん` },
      { type: "text", text: `${params.senderName} さんからFoRが届きました！` },
      {
        type: "details",
        items: [
          {
            label: "受け取ったFoR",
            value: `${params.amount} ${CURRENCY_LABEL}`,
          },
          { label: "送信者", value: params.senderName },
          { label: "受け取り日時", value: params.receivedAt },
        ],
      },
      {
        type: "text",
        text: "受け取ったFoRや取引履歴は、FoRのアプリからご確認いただけます。",
      },
      { type: "link", label: "FoRを確認する", url: params.appUrl },
      {
        type: "text",
        text: "FoRを通じて、人と人、人と森とのつながりが広がっていきますように。",
      },
    ],
  };
}
