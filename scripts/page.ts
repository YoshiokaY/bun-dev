/**
 * ブラウザでの画面の確認。今の src を一時フォルダにビルドして使うので、htdocs は書き換えない
 *   bun scripts/page.ts                 全ページを開いて問題を調べ、画像を .screen に保存する
 *   bun scripts/page.ts --diff          main から分かれた時点と見た目を比べる（--base=<ブランチ> で変更できる）
 *   bun scripts/page.ts about/ a.html   確認するページを絞る（htdocs からのパス）
 *   --browser=webkit | firefox          標準の Chrome 以外で開く（ブラウザのインストールが必要）
 */
import { rm } from "node:fs/promises";
import { parseArgs } from "node:util";
import { outDir } from "./build/config";
import { allTasks, runTasks } from "./build/tasks";
import { launchBrowser } from "./page/browser";
import { checkPages } from "./page/check";
import { diffPages } from "./page/diff";

const main = async () => {
  const { values, positionals } = parseArgs({
    options: { diff: { type: "boolean" }, base: { type: "string", default: "main" }, browser: { type: "string", default: "chrome" } },
    allowPositionals: true,
  });
  if (!(await runTasks(allTasks))) return false;

  const browser = await launchBrowser(values.browser);
  try {
    if (values.diff) return await diffPages(browser, positionals, values.base);
    return await checkPages(browser, positionals, values.browser);
  } finally {
    await browser.close();
  }
};

try {
  if (!(await main())) process.exitCode = 1;
} catch (error) {
  console.error(`[page] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
} finally {
  await rm(outDir, { recursive: true, force: true });
}
