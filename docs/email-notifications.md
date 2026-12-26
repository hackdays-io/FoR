# メール通知

Privy にメール / Google で登録しているユーザーへ、[Resend](https://resend.com) でお知らせメールを送ります。
文面、送信の条件、スケジュールはすべてこのリポジトリで管理し、Resend の管理画面ではテンプレートを作りません。
wallet だけでログインしている人は、メールアドレスがないため対象外です。

## 通知の種類

| 種類 | 送るタイミング | きっかけ | 文面 |
| --- | --- | --- | --- |
| FoR を受け取った | 送金のたび | Goldsky Webhook（`TransferViaRouter`） | `templates/for-received.ts` |
| ユーザー情報の確認が完了した | allowlist に登録されたとき | Goldsky Webhook（`AllowedUser`） | `templates/account-approved.ts` |
| おすそ分けが追加された（**停止中**） | 毎朝 8 時台（JST）に、前日分を 1 通にまとめて | Vercel Cron | `templates/osusowake-added.ts` |

### おすそ分けの通知は停止中

プロフィールを作成済みのユーザー全員に送るため、Resend の無料枠（1 日 100 通）に達する可能性があります。
そのため、コードは残したまま自動実行を登録せず、受信設定ページにも表示していません。
プロフィールがない人は利用規約に同意していない可能性があるため、対象に含めません。

再開するときは、送信数の上限を見直したうえで次の 3 つを行います。

1. `kinds.ts` の `ACTIVE_NOTIFICATION_KINDS` に `osusowake-added` を加える
2. `packages/frontend/vercel.json` を次の内容で作る（23:00 UTC = 翌朝 8 時 JST）

   ```json
   { "crons": [{ "path": "/api/cron/osusowake", "schedule": "0 23 * * *" }] }
   ```

3. Vercel の Production に `CRON_SECRET` を設定する

## 文面やデザインを直す

コードは `packages/frontend/app/lib/mail/` にあります。

- 各メールの件名と本文: `templates/*.ts`
- 共通フッターと署名: `content.ts`
- HTML のレイアウトと色: `render.tsx`

文面は 1 か所に書けば、HTML 版とテキスト版の両方に反映されます。
`pnpm ladle:serve` を実行すると、「Mail」のストーリーで送信せずに見た目を確認できます。

## 受信設定と配信停止

- 初期設定は「受け取る」です。`/settings/notifications` で、種類ごとに停止できます
- 設定は Privy ユーザーの `custom_metadata`（`mail_for_received` など）に保存します
- すべてのメールに `List-Unsubscribe` / `List-Unsubscribe-Post` ヘッダーを付けます。Gmail などの「メーリングリストの登録解除」を押すと、その種類の通知だけが止まります

## 二重送信を防ぐ仕組み

送信済みの記録は持っていません。代わりに Resend の idempotency key を使い、同じ出来事の通知は 24 時間に 1 通しか届かないようにしています。
このため、24 時間より前の送金や登録は通知しません。サブグラフを再デプロイしたときに、過去の取引の通知がまとめて届くのを防ぐ意味もあります。

## セットアップ

### 1. Resend とドメイン

1. Resend で送信用のサブドメイン（例: `mail.forforest.app`）を追加する。`forforest.app` 本体の SPF は既存のメール用に設定されているので、触らない
2. 表示された SPF / DKIM の DNS レコードを `forforest.app` の DNS に追加し、認証が済むのを待つ
3. API キーを Sending access で作る

`_dmarc.forforest.app` には `p=quarantine` の DMARC がすでにあり、サブドメインにも適用されます。認証が済む前に送ると、迷惑メールに入ります。

### 2. 環境変数（Vercel の Production）

| 変数 | 説明 |
| --- | --- |
| `PRIVY_APP_SECRET` | Privy の App Secret。受信設定ページにも必要 |
| `RESEND_API_KEY` | Resend の API キー |
| `MAIL_FROM` | 差出人。例: `FoR <noreply@mail.forforest.app>` |
| `UNSUBSCRIBE_SECRET` | 配信停止リンクの署名鍵。`openssl rand -hex 32` で作る |
| `GOLDSKY_WEBHOOK_SECRET` | Webhook の検証用。同じく `openssl rand -hex 32` で作る |
| `CRON_SECRET` | おすそ分け通知の Cron の検証用。停止中は設定しない（未設定ならエンドポイントは動かない） |
| `APP_URL` | メール内リンクの URL。任意。未設定なら `https://wallet.forforest.app/` |

上の 4 つのどれかが欠けていると、メールは送られません。Preview 環境に設定しなければ、検証中に実際のユーザーへ届くことはありません。

### 3. Goldsky Webhook

本番に環境変数を入れてデプロイしたあとに作ります。

```bash
goldsky subgraph webhook create for-base/0.0.0 \
  --name for-mail-transfer --entity transfer_via_router \
  --url https://wallet.forforest.app/api/webhooks/goldsky \
  --secret "<GOLDSKY_WEBHOOK_SECRET>"

goldsky subgraph webhook create for-base/0.0.0 \
  --name for-mail-allowlist --entity allowed_user \
  --url https://wallet.forforest.app/api/webhooks/goldsky \
  --secret "<GOLDSKY_WEBHOOK_SECRET>"
```

Webhook はサブグラフのバージョンごとに作るものです。サブグラフのバージョンを上げたら、新しいバージョンにも作り直してください。

### 4. 動作確認

1. メール / Google で登録したアカウントに少額の FoR を送り、届くことを確かめる
2. Gmail で「メッセージのソースを表示」を開き、SPF / DKIM / DMARC がすべて PASS になっていることを確かめる
3. 「メーリングリストの登録解除」を押し、`/settings/notifications` でオフになることを確かめる

## 運用

- **送信数の上限**: Resend の無料プランは 1 日 100 通、月 3,000 通です。1 日の区切りは 9 時（JST）です。上限を超えた分は届きません
- **おすそ分けの再送（再開後）**: Vercel Cron は失敗しても自動で再実行されません。失敗した日は、次のコマンドで再実行します。最初の送信から 24 時間以内なら、届いた人に二重に送られることはありません

```bash
curl -H "Authorization: Bearer <CRON_SECRET>" \
  "https://wallet.forforest.app/api/cron/osusowake?date=YYYY-MM-DD"
```

- **ログ**: Vercel のログに `[mail]` で始まる行が出ます。メールアドレスは記録しません
