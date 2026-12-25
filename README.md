# bun-dev

静的HTMLサイト向けの開発環境です。ビルドには [Bun](https://bun.com/) を使います。
既存のHTMLファイルに対してSCSS、TypeScript、画像最適化機能を含む包括的な開発環境を提供します。

## 特徴

- ✅ SCSS → CSS コンパイル
- ✅ TypeScript → JavaScript トランスパイル
- ✅ 画像圧縮（Bun.Image / SVGO）
- ✅ WebP変換
- ✅ Tailwind CSS v4 対応
- ✅ ライブリロード（Bun.serve）
- ✅ Oxlint / Stylelint / MarkupLint
- ✅ ブラウザでの画面の確認と、見た目の比較（Playwright）
- ✅ ヘッダーなどの共通部分の一括管理と、ひな形からのページ作成
- ✅ 環境変数による設定管理

## インストール

[Bun](https://bun.com/) の最新版を使います。

```sh
bun install
```

## 開発環境の起動

```sh
bun start
```

http://localhost:3000 でサイトが開きます（使用中なら 3001 以降の空いている番号）。

- HTML・JS を変更すると画面を読み直し、CSS だけの変更なら画面はそのままで CSS を差し替えます
- 起動時に表示される「スマホなど」の URL は、同じネットワークの端末から開けます。共用のネットワークでは、ほかの人からも見える点に注意してください
- ブラウザを自動で開きたくない場合は `bun start --no-open` を使います

## ビルド

```sh
bun run build
```

## 環境設定

`.env`ファイルで各種設定を管理できます：

```env
# CSS・JSを圧縮する（デフォルト: true）
MINIFY=false

# 画像を圧縮する（デフォルト: true）
COMPRESS_IMAGES=false

# 画像をWebPに変換する（デフォルト: false）
CONVERT_TO_WEBP=false

# 共通部分とひな形のリンクを相対パスにする（デフォルト: false）
RELATIVE_PATH=false

# アセット出力先ディレクトリ（デフォルト: htdocs/_assets配下に出力）
ASSETS_OUTPUT_DIR=_assets
```

## ファイル構成

### 開発ファイル
- **HTML**: `htdocs/` 配下に直接配置
- **共通部分**: `src/_parts/` 配下（各ページの目印の間に書き込む）
- **ページのひな形**: `src/_templates/page.html`
- **SCSS**: `src/_assets/css/` 配下（`_`で始まらないファイルがビルド対象）
- **JS/TS**: `src/_assets/js/` 配下の直下ファイル
- **画像**: `src/_assets/img/` 配下

### 出力ファイル
- **CSS**: `htdocs/{ASSETS_OUTPUT_DIR}/css/`
- **JS**: `htdocs/{ASSETS_OUTPUT_DIR}/js/`
- **画像**: `htdocs/{ASSETS_OUTPUT_DIR}/img/`

## ページの追加

```sh
bun run new about/company --title="会社概要"   # htdocs/about/company/index.html
bun run new about/map.html --title="地図"      # ファイル名を指定する場合
```

ひな形（`src/_templates/page.html`）から、共通部分の入ったページを作ります。`--description="説明文"` を付けると meta description も入ります。

### 共通部分

ヘッダーなどは `src/_parts/` で管理し、各ページの目印の間に書き込みます。

```html
<!-- part:header -->
（src/_parts/header.html の内容が入る）
<!-- /part:header -->
```

- `src/_parts/` のファイルを編集すると、目印のある全ページに反映されます。`bun start` の間は自動で、それ以外では `bun run parts` を実行します。`bun run build` では反映しません
- 目印の間を直接編集しても、次に反映したときに上書きされます。ずれたページがあると、`bun run check` と CI が失敗します
- 目印のないページは変更しません。既存のページは、目印を書き足したものから共通化できます
- ファイルを足せば、共通部分を増やせます（`src/_parts/cta.html` なら `<!-- part:cta -->` と `<!-- /part:cta -->`）。共通部分の中で、ほかの共通部分は使えません
- そのページ自身へのリンクには、`aria-current="page"` を自動で付けます
- 使えるのは UTF-8 のページだけです

### 相対パスにする場合

共通部分とひな形のリンクは、`/about/` のように `/` から書きます。`.env` で `RELATIVE_PATH=true` にすると、書き込むときに `../about/` のような、ページの深さに合わせた相対パスへ変換します。設定を変えたら `bun run parts` を実行してください。

変換するのは、共通部分と、`bun run new` で作るときのひな形だけです。既存のページの本文、`style` 属性や JS の中のパスは変わりません。

## コマンド

| コマンド | 説明 |
|---------|------|
| `bun start` | 開発サーバー起動（ビルドの監視 + ブラウザ表示） |
| `bun run build` | 型チェック + 本番ビルド |
| `bun run build:check` | 本番ビルドの成否だけを確認（`htdocs` は書き換えない） |
| `bun run build:watch` | ビルドの監視のみ |
| `bun run new <パス> --title="…"` | ひな形から新しいページを作成 |
| `bun run parts` | 共通部分を全ページに反映 |
| `bun run parts:check` | 共通部分とずれたページがないかを確認（検査のみ・CI用） |
| `bun run check` | 型チェック + 全リンター + 共通部分のずれをまとめて確認（検査のみ） |
| `bun run check:page` | 全ページをブラウザで開いて問題を調べ、画像を保存 |
| `bun run check:visual` | `main` から分かれた時点と見た目を比較 |
| `bun run typecheck` | 型チェックのみ |
| `bun run serve` | ビルドせず、今の htdocs をブラウザで表示 |
| `bun run lint` | Oxlint実行（自動修正あり） |
| `bun run lint:check` | Oxlint実行（検査のみ・CI用） |
| `bun run lint:css` | Stylelint実行（自動修正あり） |
| `bun run lint:css:check` | Stylelint実行（検査のみ・CI用） |
| `bun run lint:markup` | MarkupLint実行（自動修正あり） |
| `bun run lint:markup:check` | MarkupLint実行（検査のみ・CI用） |
| `bun run lint:all` | 全リンター実行 |
| `bun run audit:check` | 脆弱性の確認（high 以上で失敗・CI用） |

## 画面の確認

`htdocs` のすべての HTML を、SP（375px）と PC（1280px）の幅で開いて確認します。パソコンに入っている Google Chrome を使います。今の `src` を一時フォルダにビルドして使うので、事前のビルドは不要で、`htdocs` も書き換えません。画像は `.screen/` に保存します（Git の対象外）。

```sh
bun run check:page                   # 全ページ
bun run check:page about/            # フォルダやファイルで絞る（htdocs からのパス）
bun run check:page --browser=webkit  # Safari 系で確認（firefox も指定可）
```

次の問題があると失敗します。

- JS の例外と `console.error`
- サイト内のファイルの読み込みの失敗
- ページの横はみ出し
- アクセシビリティの重大な問題（[axe-core](https://github.com/dequelabs/axe-core) を使用）

WebKit と Firefox は、使う前に `bunx --bun playwright install webkit` のように入れてください（1つ約300MB）。

### 見た目の比較（VRT）

```sh
bun run check:visual                 # main から分かれた時点と比べる
bun run check:visual --base=HEAD     # 最後のコミットと比べる
```

比べる相手もその場でビルドして撮るので、基準の画像を管理する必要はありません。見た目が変わったページは、`.screen/diff/` に変更前（`before`）、変更後（`after`）、差分（`diff`）の画像を保存します。意図した変更かどうかは人が判断するものなので、違いがあっても失敗にはなりません。

日時や動画など、開くたびに変わる内容は違いとして出ます。`.php` のページは対象外です。

PR の CI でも両方を実行します。画像は、実行結果の画面の Artifacts からダウンロードできます（7日間）。

## AI エージェントと使う

AI コーディングエージェント向けの手順、書き方、分担のルールは [AGENTS.md](AGENTS.md) にまとめています。

- AGENTS.md に対応したツールは、リポジトリを開くと自動で読み込みます
- Claude Code は `CLAUDE.md` があると AGENTS.md を読みません。`CLAUDE.md` を置く場合は、先頭に `@AGENTS.md` と書いてください（`CLAUDE.md` は Git の対象外です）
- エージェントの作業は `bun run check` と `bun run build:check` の成功を完了の条件にしています。画面に関わる変更では `bun run check:page` と `bun run check:visual` も使います。どれも Git で管理しているファイルを書き換えないので、人が確認するときにも使えます
- コミット、push、`main` への反映は人が行います

複数のエージェントに同時に任せるときは、作業ごとにブランチと worktree を用意します。

```sh
git worktree add ../bun-dev-contact -b feature/contact
cd ../bun-dev-contact && bun install
```

全員の変更をまとめたら、最後に1回だけビルドして `htdocs` に反映します。

## リンター・フォーマッター

- **Oxlint**: JavaScript/TypeScript（型情報を使うルールを含む）
- **Stylelint**: SCSS
- **MarkupLint**: HTML
- **Prettier**: コードフォーマット

VSCode で開くと、必要な拡張機能（Oxc / Prettier / Stylelint）が推奨として表示されます。

## ディレクトリ構造

```
project/
├── htdocs/                 # 出力先・静的ファイル
│   ├── index.html
│   ├── _assets/           # ビルド済みアセット
│   │   ├── css/
│   │   ├── js/
│   │   └── img/
│   └── sample.html
├── src/                   # ソースファイル
│   ├── _parts/            # 共通部分（ヘッダーなど）
│   ├── _templates/        # 新しいページのひな形
│   └── _assets/
│       ├── css/           # SCSS
│       ├── js/            # JavaScript/TypeScript
│       └── img/           # 画像
├── .env                   # 環境設定
├── scripts/               # ビルドスクリプト
│   ├── build.ts           # 入口（本番ビルド / --watch で監視）
│   ├── build/             # JS・CSS・画像ごとの処理と設定
│   ├── dev.ts             # 開発サーバーの入口
│   ├── dev/               # 配信とブラウザの自動更新
│   ├── new.ts             # ページの作成
│   ├── parts.ts           # 共通部分の反映の入口
│   ├── parts/             # 共通部分の書き込みとリンクの変換
│   ├── page.ts            # 画面の確認の入口
│   └── page/              # ページの検査と見た目の比較
├── AGENTS.md              # AI エージェント向けの手順
├── package.json
└── その他設定ファイル
```

## 画像最適化

### 圧縮
`COMPRESS_IMAGES=true` で以下の最適化を実行：
- **JPEG**: Bun.Image (品質80、プログレッシブ)
- **PNG**: Bun.Image (256色に減色)
- **GIF**: 圧縮せずそのまま出力
- **SVG**: SVGO (viewBox保持)

圧縮して元より大きくなる画像は、元のまま出力します。

### WebP変換
`CONVERT_TO_WEBP=true` で JPG/PNG を WebP に変換し、元ファイルは htdocs には出力されません（src には残ります）。GIF と SVG は変換しません。

## 依存の更新

- `package.json` にあるパッケージと CI のアクションは、Dependabot が週1回、更新の PR を作ります。CI が成功していればマージできます
- その先で間接的に使われているパッケージは、`bun.lock` に古い版のまま残りがちです。月1回ほど、または新しい案件を始めるときに `bun update` を実行し、`bun run check`、`bun run build:check`、`bun run check:page` で確かめてください。ブラウザの対応データ（`caniuse-lite` など）もここで新しくなります

## 脆弱性の確認

PR を出したときと、週1回（月曜の朝）に CI で `bun run audit:check` を実行します。high 以上の脆弱性があると失敗します。

- Dependabot のセキュリティ更新は Bun に対応していないため、この確認で補っています
- `package.json` で除外している2件は、SVGO が使う domutils の問題です。自分たちの SVG しか処理しないので影響は小さいと判断しました。SVGO が対応したら `--ignore` を外してください
- 公開リポジトリでは、60日間動きがないと GitHub が週1回の実行を止めます。止まったら Actions の画面から有効に戻してください

## 注意事項

- 出力先を変更した場合は、HTMLファイルのアセットパスも更新してください
- 監視中（`bun start`）の CSS は `MINIFY` の設定にかかわらず圧縮しません。ソースマップを元の SCSS に正しく対応させるためです
- JS の構文は古いブラウザ向けに変換しません（対象は主要ブラウザの最新2バージョン）
- `src` から削除したファイルの出力は `htdocs` に残ります。不要なら手動で削除してください
- `_` で始まる SCSS ファイルは個別にビルドされません（import専用）

