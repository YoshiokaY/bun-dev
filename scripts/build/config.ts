import { existsSync, mkdtempSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// .env は Bun が自動で読み込む
const env = process.env;

/** 監視しながらのビルドか（scripts/dev.ts は常に監視する） */
export const isWatch = process.argv.includes("--watch") || path.basename(Bun.main) === "dev.ts";
/** htdocs を書き換えず、一時フォルダに出力してビルドの成否だけを確かめるか */
export const isCheck = process.argv.includes("--check");

/** CSS・JS を圧縮する（デフォルト: true） */
export const shouldMinify = env.MINIFY !== "false";
/** 画像を圧縮する（デフォルト: true） */
export const shouldCompressImages = env.COMPRESS_IMAGES !== "false";
/** 画像を WebP に変換する（デフォルト: false） */
export const shouldConvertToWebP = env.CONVERT_TO_WEBP === "true";

export const rootDir = path.resolve(import.meta.dir, "../..");
export const srcDir = path.join(rootDir, "src/_assets");
export const publicDir = path.join(rootDir, "htdocs");
export const outDir = isCheck ? mkdtempSync(path.join(tmpdir(), "bun-dev-check-")) : path.join(publicDir, env.ASSETS_OUTPUT_DIR || "_assets");

/** dir の中から pattern に合うファイルを探し、絶対パスで返す。dir がなければ空の配列を返す */
export const findFiles = (dir: string, pattern: string) => (existsSync(dir) ? [...new Bun.Glob(pattern).scanSync({ cwd: dir, absolute: true })].sort() : []);

/** 内容が変わったときだけ書き出す（不要なブラウザの再読み込みを防ぐ） */
export const writeIfChanged = async (file: string, content: string | Uint8Array) => {
  const next = Buffer.from(content);
  const current = Bun.file(file);
  if ((await current.exists()) && next.equals(await current.bytes())) return;
  await mkdir(path.dirname(file), { recursive: true });
  await Bun.write(file, next);
};
