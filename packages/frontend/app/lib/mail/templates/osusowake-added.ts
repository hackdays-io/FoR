import { CURRENCY_LABEL } from "~/lib/currency";
import type { MailBlock, MailContent } from "../content";

/** 概要は自由入力で長さの上限が無いため、メールでは冒頭だけ載せる */
const MAX_DESCRIPTION_LENGTH = 200;

export interface OsusowakeMailItem {
  title: string;
  /** 「支払先」が空欄のおすそ分けでは null（行ごと省く） */
  providerName: string | null;
  /** 表示用に整形済みの数量 */
  amount: string;
  description: string;
}

export interface OsusowakeAddedParams {
  userName: string;
  /** 1 日分をまとめて 1 通で送るため複数になりうる */
  items: OsusowakeMailItem[];
  appUrl: string;
}

function truncate(text: string): string {
  const chars = [...text.trim()];
  return chars.length <= MAX_DESCRIPTION_LENGTH
    ? chars.join("")
    : `${chars.slice(0, MAX_DESCRIPTION_LENGTH).join("")}…`;
}

function itemBlocks(item: OsusowakeMailItem): MailBlock[] {
  const description = truncate(item.description);
  return [
    { type: "heading", text: item.title },
    {
      type: "details",
      items: [
        ...(item.providerName
          ? [{ label: "提供者", value: item.providerName }]
          : []),
        { label: "必要なFoR", value: `${item.amount} ${CURRENCY_LABEL}` },
      ],
    },
    ...(description ? [{ type: "text" as const, text: description }] : []),
  ];
}

export function osusowakeAddedMail(params: OsusowakeAddedParams): MailContent {
  return {
    subject: "新しいおすそ分けが届きました！｜FoR",
    blocks: [
      { type: "text", text: `${params.userName} さん` },
      { type: "text", text: "FoRに新しい「おすそ分け」が追加されました！" },
      ...params.items.flatMap(itemBlocks),
      {
        type: "text",
        text: "どんなおすそ分けがあるのか、ぜひのぞいてみてください。",
      },
      { type: "link", label: "おすそ分けを見る", url: params.appUrl },
    ],
  };
}
