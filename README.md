# webpack-dev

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

# アセット出力先ディレクトリ（デフォルト: htdocs/_assets配下に出力）
ASSETS_OUTPUT_DIR=_assets
```

## ファイル構成

### 開発ファイル
- **HTML**: `htdocs/` 配下に直接配置
- **SCSS**: `src/_assets/css/` 配下（`_`で始まらないファイルがビルド対象）
- **JS/TS**: `src/_assets/js/` 配下の直下ファイル
- **画像**: `src/_assets/img/` 配下

### 出力ファイル
- **CSS**: `htdocs/{ASSETS_OUTPUT_DIR}/css/`
- **JS**: `htdocs/{ASSETS_OUTPUT_DIR}/js/`
- **画像**: `htdocs/{ASSETS_OUTPUT_DIR}/img/`

## コマンド

| コマンド | 説明 |
|---------|------|
| `bun start` | 開発サーバー起動（ビルドの監視 + ブラウザ表示） |
| `bun run build` | 型チェック + 本番ビルド |
| `bun run build:watch` | ビルドの監視のみ |
| `bun run typecheck` | 型チェックのみ |
| `bun run serve` | ビルドせず、今の htdocs をブラウザで表示 |
| `bun run lint` | Oxlint実行（自動修正あり） |
| `bun run lint:check` | Oxlint実行（検査のみ・CI用） |
| `bun run lint:css` | Stylelint実行 |
| `bun run lint:markup` | MarkupLint実行（自動修正あり） |
| `bun run lint:markup:check` | MarkupLint実行（検査のみ・CI用） |
| `bun run lint:all` | 全リンター実行 |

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
│   └── _assets/
│       ├── css/           # SCSS
│       ├── js/            # JavaScript/TypeScript
│       └── img/           # 画像
├── .env                   # 環境設定
├── scripts/               # ビルドスクリプト
│   ├── build.ts           # 入口（本番ビルド / --watch で監視）
│   ├── build/             # JS・CSS・画像ごとの処理と設定
│   ├── dev.ts             # 開発サーバーの入口
│   └── dev/               # 配信とブラウザの自動更新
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

## 注意事項

- 出力先を変更した場合は、HTMLファイルのアセットパスも更新してください
- 監視中（`bun start`）の CSS は `MINIFY` の設定にかかわらず圧縮しません。ソースマップを元の SCSS に正しく対応させるためです
- JS の構文は古いブラウザ向けに変換しません（対象は主要ブラウザの最新2バージョン）
- `src` から削除したファイルの出力は `htdocs` に残ります。不要なら手動で削除してください
- `_` で始まる SCSS ファイルは個別にビルドされません（import専用）

