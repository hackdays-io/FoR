# FoR - Distribution Transfer System

FORトークンの分配送金システム。送金時に自動的に基金・Burn・受取人へトークンを分配します。

## プロジェクト構成

```
FoR/
├── packages/
│   ├── contract/          # スマートコントラクト (Hardhat)
│   └── frontend/          # Webアプリケーション (React Router)
└── pnpm-workspace.yaml
```

## 技術スタック

### スマートコントラクト
- **Hardhat v3**: Ethereum開発環境
- **Viem**: Ethereumインタラクション
- **TypeScript**: 型安全な開発

### フロントエンド
- **React Router v7**: フルスタックReactフレームワーク
- **React 19**: UIライブラリ
- **Tailwind CSS v4**: スタイリング
- **Vite**: ビルドツール
- **TypeScript**: 型安全な開発

## フロントエンド開発方針

- `packages/frontend/app/components/ui/` にプリミティブUIコンポーネント（Button, Card, Tabs など）が格納されている
- ページやフィーチャーの実装では、これらのプリミティブコンポーネントを組み合わせて構築する
- 各コンポーネントのStorybookストーリーは同じ `ui/` ディレクトリ内に配置する（例: `button.tsx` と `buttons.stories.tsx`）

## コア機能

### 1. FORトークン
- ERC20標準準拠
- ERC2612 (permit) サポート
- オフチェーン署名による承認

### 2. Routerコントラクト
**ユーザー間送金の分配:**
- 受取人への送金
- 基金ウォレットへの自動分配
- Burnアドレスへの焼却
- 設定可能な分配比率

**商品購入時の送金:**
- FORのロック機能（キャンセル期間）
- ロック期間経過後の分配実行
- 運営者による引き出し制御

### 3. MCPサーバー (`/api/mcp`)
AI エージェント向けの読み取り専用 API。フロントエンドの resource route として動く。
- Goldsky サブグラフの取引データと、Namespace の ENS サブネーム（プロフィール名）を返す
- 新着取引のカーソル方式ポーリング、アドレス → 表示名の一括変換
- 実装は `packages/frontend/app/lib/mcp/`、仕様は [docs/mcp.md](./docs/mcp.md)

### 4. メール通知
メール / Google 登録ユーザーへ Resend でお知らせメールを送る。文面もロジックもコードで管理する。
- FoR の受け取り・ユーザー情報の確認完了（Goldsky Webhook）、おすそ分けの追加（Vercel Cron、1 日 1 回。送信数の上限のため停止中）
- 受信設定は Privy ユーザーの custom_metadata に保存する（DB は持たない）
- 実装は `packages/frontend/app/lib/mail/`、文面は `templates/`、仕様は [docs/email-notifications.md](./docs/email-notifications.md)

## 開発コマンド

### モノレポ全体
```bash
# 依存関係のインストール
pnpm install

# 全パッケージのビルド
pnpm build

# 全パッケージの開発サーバー起動
pnpm dev

# テスト実行
pnpm test
```

### コントラクト (packages/contract/)
```bash
cd packages/contract

# コンパイル
pnpm build

# テスト
pnpm test

# デプロイ（実装予定）
pnpm deploy
```

### フロントエンド (packages/frontend/)
```bash
cd packages/frontend

# 開発サーバー起動
pnpm dev

# プロダクションビルド
pnpm build

# 型チェック
pnpm typecheck
```

## Issue作成、PR作成

- Issue template .github/ISSUE_TEMPLATE/general.md
- PR template .github/PULL_REQUEST_TEMPLATE.md

## 環境要件

- Node.js >= 18.18.0
- pnpm 9.12.0

## リファレンス

- [Hardhat Documentation](https://hardhat.org/docs)
- [React Router Documentation](https://reactrouter.com/en/main)
- [Viem Documentation](https://viem.sh/)
- [ERC2612 Specification](https://eips.ethereum.org/EIPS/eip-2612)
