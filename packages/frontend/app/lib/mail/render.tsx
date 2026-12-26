import type { CSSProperties } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  FOOTER,
  type MailBlock,
  type MailContent,
  TEAM_SIGNATURE,
} from "./content";

/**
 * メールのレイアウト（共通のヘッダー・署名・フッター）。
 * メールクライアントは外部 CSS をほとんど解釈しないため、style 属性と table で組む。
 * 名前やおすそ分けの概要などユーザーの自由入力は、React がエスケープする。
 */

const color = {
  text: "#222222",
  subtle: "#666666",
  border: "#e5e5e5",
  background: "#f5f5f2",
  accent: "#00794f",
};

const paragraph: CSSProperties = {
  margin: "0 0 16px",
  fontSize: 15,
  lineHeight: 1.8,
  whiteSpace: "pre-line",
};

const footerText: CSSProperties = {
  margin: "0 0 8px",
  fontSize: 12,
  lineHeight: 1.7,
  color: color.subtle,
  whiteSpace: "pre-line",
};

function Block({ block }: { block: MailBlock }) {
  switch (block.type) {
    case "text":
      return <p style={paragraph}>{block.text}</p>;
    case "heading":
      return (
        <h2 style={{ margin: "24px 0 8px", fontSize: 17, lineHeight: 1.6 }}>
          {block.text}
        </h2>
      );
    case "details":
      return (
        <div
          style={{
            margin: "0 0 16px",
            padding: "12px 16px",
            backgroundColor: color.background,
            borderRadius: 8,
            fontSize: 15,
            lineHeight: 1.8,
          }}
        >
          {block.items.map((item) => (
            <div key={item.label}>
              {item.label}：{item.value}
            </div>
          ))}
        </div>
      );
    case "link":
      return (
        <p style={{ margin: "0 0 16px" }}>
          <a
            href={block.url}
            style={{
              display: "inline-block",
              padding: "12px 24px",
              borderRadius: 24,
              backgroundColor: color.accent,
              color: "#ffffff",
              fontSize: 15,
              fontWeight: "bold",
              textDecoration: "none",
            }}
          >
            {block.label}
          </a>
        </p>
      );
  }
}

function MailLayout({
  content,
  settingsUrl,
}: {
  content: MailContent;
  settingsUrl: string;
}) {
  return (
    <html lang="ja">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{content.subject}</title>
      </head>
      <body
        style={{
          margin: 0,
          padding: 0,
          backgroundColor: color.background,
          color: color.text,
          fontFamily:
            "'Hiragino Sans', 'Noto Sans JP', 'Yu Gothic', Meiryo, sans-serif",
        }}
      >
        <table
          role="presentation"
          width="100%"
          cellPadding={0}
          cellSpacing={0}
          style={{ backgroundColor: color.background }}
        >
          <tbody>
            <tr>
              <td align="center" style={{ padding: "24px 12px" }}>
                <table
                  role="presentation"
                  width="100%"
                  cellPadding={0}
                  cellSpacing={0}
                  style={{
                    maxWidth: 560,
                    backgroundColor: "#ffffff",
                    borderRadius: 12,
                    textAlign: "left",
                  }}
                >
                  <tbody>
                    <tr>
                      <td style={{ padding: "32px 24px 16px" }}>
                        {content.blocks.map((block, index) => (
                          // biome-ignore lint/suspicious/noArrayIndexKey: 静的な HTML を 1 度書き出すだけで並び替えは起きない
                          <Block key={index} block={block} />
                        ))}
                        <p style={paragraph}>{TEAM_SIGNATURE}</p>
                      </td>
                    </tr>
                    <tr>
                      <td
                        style={{
                          padding: "20px 24px 24px",
                          borderTop: `1px solid ${color.border}`,
                        }}
                      >
                        <p style={{ ...footerText, fontWeight: "bold" }}>
                          {FOOTER.title}
                        </p>
                        <p style={footerText}>{FOOTER.tagline}</p>
                        <p style={footerText}>
                          {FOOTER.automated}
                          {"\n"}
                          {FOOTER.contactLabel}：
                          <a
                            href={FOOTER.contactUrl}
                            style={{ color: color.subtle }}
                          >
                            {FOOTER.contactUrl}
                          </a>
                        </p>
                        <p style={{ ...footerText, margin: 0 }}>
                          {FOOTER.unsubscribe}
                          {"\n"}
                          <a href={settingsUrl} style={{ color: color.subtle }}>
                            {FOOTER.settingsLabel}
                          </a>
                        </p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}

function blockToText(block: MailBlock): string {
  switch (block.type) {
    case "text":
      return block.text;
    case "heading":
      return `■ ${block.text}`;
    case "details":
      return block.items
        .map((item) => `${item.label}：${item.value}`)
        .join("\n");
    case "link":
      return `▼ ${block.label}\n${block.url}`;
  }
}

export interface RenderedMail {
  subject: string;
  html: string;
  text: string;
}

export function renderMail(
  content: MailContent,
  settingsUrl: string,
): RenderedMail {
  const html = `<!DOCTYPE html>${renderToStaticMarkup(
    <MailLayout content={content} settingsUrl={settingsUrl} />,
  )}`;

  const text = [
    ...content.blocks.map(blockToText),
    TEAM_SIGNATURE,
    "――――――――――",
    `${FOOTER.title}\n${FOOTER.tagline}`,
    `${FOOTER.automated}\n${FOOTER.contactLabel}：${FOOTER.contactUrl}`,
    `${FOOTER.unsubscribe}\n${FOOTER.settingsLabel}：${settingsUrl}`,
  ].join("\n\n");

  return { subject: content.subject, html, text };
}
