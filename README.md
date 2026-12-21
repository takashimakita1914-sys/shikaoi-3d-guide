# SHIKAOI 3D GUIDE

道の駅しかおい裏の観光インフォメーションデスクに置くタブレット向けの、鹿追町3D観光・グルメ案内です。

- **案内端末（キオスク）**：3D地形地図、食べたい料理から探すグルメ検索、営業中判定、施設詳細、実際の道路網に基づく道案内、スマートフォンへのQR連携、季節イベント（しかりべつ湖コタン・福原山荘の紅葉など）、ふるさと納税を紹介する待機画面、英語表示
- **管理画面**（`/admin`）：施設・営業時間・臨時休業・メニュー価格、イベント（中止・延期）、待機画面、返礼品、お知らせ、通行規制、端末設定を職員が更新。権限・承認・変更履歴・復元・CSV一括更新・利用状況

仕様の正本は `docs/SHIKAOI_3D_GUIDE_SPEC.md`、進捗は `docs/IMPLEMENTATION_STATUS.md`、試験結果は `docs/TEST_REPORT.md` です。

## 必要なもの

- Node.js 22.18 以上（サーバーは Node の TypeScript 型除去と `node:sqlite` を使用。追加のDBサーバーは不要）
- npm

## 起動（開発）

```bash
npm ci
```

```bash
npm run dev
```

- 案内端末：http://localhost:5173/?kiosk=1 （通常のWeb表示は `?kiosk=1` なし）
- 管理画面：http://localhost:5173/admin.html
- APIサーバー：http://127.0.0.1:8787 （Vite から `/api` をプロキシ）

初回起動時、空のDB（既定 `data/runtime/shikaoi.sqlite`、Git管理外）に `data/seed/bundle.json` の実データと初期管理者 `admin` を作成します。初期パスワードは環境変数 `ADMIN_INITIAL_PASSWORD` で与えるか、未指定ならサーバー起動時のコンソールに一度だけ表示されます。初回ログイン時に変更が必要です。

### 便利なURLパラメーター（確認用）

| パラメーター | 内容 |
|---|---|
| `?kiosk=1` | 案内端末モード（待機画面・無操作リセット・選択不可）|
| `?nosignage=1` | 待機画面から始めない |
| `?now=2027-02-10T11:00:00%2B09:00` | 指定日時として営業判定・イベント状態を表示 |
| `?nomap=1` | 3D地図を使わず一覧表示（WebGL非対応時の代替表示の確認）|
| `?lang=en` | 英語で開始 |

## 本番相当の起動

```bash
npm run build
```

```bash
npm start
```

`dist/` を同じサーバーが配信します（既定 `127.0.0.1:8787`）。環境変数は `.env.example` を参照してください（`.env` はコミットしません）。公開・配置の手順は `docs/DEPLOYMENT_GUIDE.md`、サーバー構成の仕様は `docs/SERVER_SPEC.md`、引き継ぎは `docs/HANDOVER.md`、変更と公開の進め方（プルリクエストでの確認・反映）は `docs/WORKFLOW.md`。

### GitHub Pages 版（静的公開）

```bash
npx vite build --mode pages
```

`dist-pages/` を GitHub Pages に置く静的版です（管理画面・APIなし）。main への push で `.github/workflows/pages.yml` が自動公開します。詳細は `docs/DEPLOYMENT_GUIDE.md`。

## 試験

```bash
npm run typecheck
```

```bash
npm test
```

```bash
npm run test:e2e
```

E2E は本番ビルドと使い捨てDBで API を起動し、横向きタブレット（1180×820・1024×768）とスマートフォン（iPhone 13 相当）で実行します。結果は `docs/TEST_REPORT.md`、画面写真は `docs/screenshots/`。

## データの更新

| コマンド | 内容 |
|---|---|
| `npm run data:import -- <HTMLディレクトリ> <取得日>` | 鹿追町観光協会サイトの施設ページから抽出（`data/import/`）|
| `node --disable-warning=ExperimentalWarning scripts/build-seed.mjs` | 抽出結果＋キュレーション（`data/curation/`）→ `data/seed/bundle.json` と同梱スナップショット `public/data/bundle.json` |
| `npm run data:roads` | 国土地理院ベクトルタイルから道路グラフ `public/data/roads.json` を生成 |

運用中の更新は管理画面で行います（DBが正）。同梱スナップショットはAPIに接続できない時の予備です。

## 構成

```
src/domain/   営業判定・祝日・検索・経路(A*)・QR共有・イベント・待機画面・公開判定（端末とサーバー共通）
src/map/      MapLibre＋地理院タイル（標高・航空写真・ベクトル）
src/ui/       案内端末UI（React）
src/admin/    管理画面UI
server/       API（node:http + node:sqlite）、認証・権限・監査・CSV
db/migrations SQLスキーマ
data/         取込結果・キュレーション・seed
tests/        unit / integration / e2e
docs/         仕様・状況・試験・運用・データ出典・不足一覧
```

詳細は `docs/ARCHITECTURE.md`。
