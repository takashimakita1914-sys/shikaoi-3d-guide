# 配置・公開ガイド

> サーバー版の構成・設定・運用の仕様は `docs/SERVER_SPEC.md`、引き継ぎは `docs/HANDOVER.md`。設定ファイルの見本は `deploy/`（systemd・Caddy・環境変数・バックアップ）。

> 本番公開・サーバー契約・DNS・証明書の取得は、町・観光協会の承認を得てから実施する。ここでは手順のみを示す（開発作業では実施していない）。

## 構成案

| 案 | 内容 | 向いている場合 |
|---|---|---|
| A. 小規模VPS／町の既存サーバー（推奨） | Node 22 で `npm start`。前段に HTTPS リバースプロキシ（Caddy / nginx） | QRをスマホで開くため、インターネットから届くURLが必要 |
| B. 道の駅内のPC（LAN） | 端末とPCを同一LANに置く | QR連携を使わない場合のみ（スマホから開けない）|

QR連携（スマホで道案内を引き継ぐ）には、案 A のように HTTPS の公開URLが必要。

## GitHub Pages 版（静的公開・すぐに使える）

リポジトリを公開設定にすると、GitHub Pages で無料・HTTPS の公開URLが得られる。3D地図・料理検索・施設詳細・道案内・QR連携・イベント・待機画面・ふるさと納税紹介は動作する。

- 公開URL：`https://<owner>.github.io/<repo>/`（案内端末は `…/?kiosk=1`）
- ビルド：`npx vite build --mode pages`（出力 `dist-pages/`。`PAGES_BASE`・`PAGES_URL` 環境変数で変更可）
- 配置：`.github/workflows/pages.yml` が main への push で型検査・単体試験・ビルドを行い Pages に配置する
- **含まれないもの**：管理画面・API・利用状況の記録（静的配信のため）。情報の更新は `data/curation/` を編集して `scripts/build-seed.mjs` を実行し、`public/data/bundle.json` をコミットして main に反映する（職員が画面から更新する運用は、案A等のサーバー版が必要）
- 初回設定（リポジトリ所有者が GitHub 画面で実施）：
  1. Settings → General → Danger Zone → Change visibility → Public
  2. Settings → Pages → Build and deployment → Source を「GitHub Actions」
  3. Actions タブで「Deploy to GitHub Pages」が成功したことを確認

## 手順（案A）

1. Node.js 22.18 以上を用意。
2. ソースを配置し、依存を導入してビルド。

```bash
npm ci
```

```bash
npm run build
```

3. `.env.example` を参考に環境変数を設定（値はサーバー上でのみ管理）。
   - `HOST=127.0.0.1`（リバースプロキシ経由で公開）、`PORT=8787`
   - `DB_PATH`（バックアップ対象のディレクトリ）
   - `COOKIE_SECURE=1`（HTTPS の場合）
   - `ADMIN_INITIAL_PASSWORD`（初回のみ。起動後に管理画面で変更し、環境変数からは削除）
4. 常駐化（systemd 等）で `npm start` を起動。
5. リバースプロキシで HTTPS 化し、`/` を `127.0.0.1:8787` へ転送。`X-Forwarded-Proto: https` を付与。
6. 管理画面 › 端末設定 › 公開URL に本番URLを登録（QRに使われる）。
7. 案内端末のブラウザで `https://{公開URL}/?kiosk=1` を全画面（ホーム画面に追加／キオスクモード）で開く。

## 案内端末の設定

- 横向き固定、自動ロック・スリープ無効、通知無効、ブラウザのアドレスバー非表示（PWA/キオスク）。
- 端末ではブラウザのパスワード保存・オートフィルを無効化。管理画面にログインしない。
- 夜間に再起動（メモリ解放）。

## バックアップ

- SQLite ファイル（`DB_PATH`）を毎日コピー。WAL モードのため、`sqlite3 shikaoi.sqlite ".backup backup.sqlite"` 等のオンラインバックアップを推奨。
- 変更履歴（audit_logs）に変更前後の全文があるため、誤更新は管理画面から復元できる。

## 更新時

1. バックアップ取得 → 2. 新しいソースで `npm ci && npm run build` → 3. サービス再起動（DB のマイグレーションは起動時に自動適用。本番DBへの適用は承認後に実施）。

## 公開前チェックリスト

- [ ] 公開URLを端末設定に登録し、実機スマホでQRを読み取って目的地が開く
- [ ] 観光インフォメーションデスクの位置を現地で確認し端末設定に反映
- [ ] 初期管理者のパスワード変更、職員アカウント作成、不要アカウント停止
- [ ] 実機タブレット（設置予定機種）で 3D 表示・タッチ操作・待機復帰を確認
- [ ] 施設情報の利用について観光協会の了承
- [ ] 返礼品情報の監修・解禁日の確認
