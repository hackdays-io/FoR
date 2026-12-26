import type { MailContent } from "../content";
import { renderMail } from "../render";
import { accountApprovedMail } from "./account-approved";
import { forReceivedMail } from "./for-received";
import { osusowakeAddedMail } from "./osusowake-added";

// 通知メールの見た目を送信せずに確認するためのプレビュー（pnpm ladle:serve）

const appUrl = "https://wallet.forforest.app/";

function Preview({ content }: { content: MailContent }) {
  const mail = renderMail(content, `${appUrl}settings/notifications`);
  return (
    <div style={{ display: "grid", gap: 16 }}>
      <p>件名: {mail.subject}</p>
      <iframe
        title={mail.subject}
        srcDoc={mail.html}
        style={{ width: "100%", height: 760, border: "1px solid #ccc" }}
      />
      <pre style={{ whiteSpace: "pre-wrap" }}>{mail.text}</pre>
    </div>
  );
}

export const ForReceived = () => (
  <Preview
    content={forReceivedMail({
      userName: "みどり",
      senderName: "あおい",
      amount: "100",
      receivedAt: "2026/12/26 12:30",
      appUrl,
    })}
  />
);

export const AccountApproved = () => (
  <Preview content={accountApprovedMail({ userName: "みどり", appUrl })} />
);

export const OsusowakeAdded = () => (
  <Preview
    content={osusowakeAddedMail({
      userName: "みどり",
      items: [
        {
          title: "庭でとれたゆず",
          providerName: "あおい",
          amount: "50",
          description: "無農薬のゆずです。\n5個セットでお渡しします。",
        },
        {
          title: "薪割り体験",
          providerName: null,
          amount: "300",
          description: "",
        },
      ],
      appUrl,
    })}
  />
);
