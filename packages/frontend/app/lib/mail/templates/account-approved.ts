import type { MailContent } from "../content";

const GUIDE_URL =
  "https://drive.google.com/file/d/1gadarBSXUKjSg42TEJmKDfShioLeMXcc/view?usp=drive_link";

export interface AccountApprovedParams {
  userName: string;
  appUrl: string;
}

export function accountApprovedMail(
  params: AccountApprovedParams,
): MailContent {
  return {
    subject: "ユーザー情報の確認が完了しました｜FoR",
    blocks: [
      { type: "text", text: `${params.userName} さん` },
      {
        type: "text",
        text: "FoRへのユーザー情報のご登録、ありがとうございます。\n運営による確認が完了し、送金、おすそ分けなど、すべての機能をご利用いただけるようになりました。",
      },
      {
        type: "text",
        text: "FoRを使って、コミュニティの仲間とFoRを送りあったり、どんな使い方があるかぜひ探索してみてください。",
      },
      { type: "link", label: "FoRを使ってみる", url: params.appUrl },
      { type: "link", label: "FoR利用ガイド", url: GUIDE_URL },
      { type: "text", text: "これからもFoRをよろしくお願いします。" },
    ],
  };
}
