/**
 * 共通部分（src/_parts）を、htdocs の各ページの目印の間に書き込む
 *   bun scripts/parts.ts          書き込む
 *   bun scripts/parts.ts --check  ずれているページがないかだけを調べる（書き換えない）
 */
import { InputError } from "./build/config";
import { syncParts } from "./parts/sync";

const isDryRun = process.argv.includes("--check");

try {
  const pages = await syncParts({ isDryRun });
  pages.forEach((page) => console.log(`[parts] ${isDryRun ? "ずれ" : "更新"}: htdocs/${page}`));
  if (pages.length === 0) console.log("[parts] すべてのページが共通部分とそろっています");
  if (isDryRun && pages.length > 0) {
    console.error("[parts] 共通部分は src/_parts を編集し、bun run parts で反映してください");
    process.exitCode = 1;
  }
} catch (error) {
  if (!(error instanceof InputError)) throw error;
  console.error(`[parts] エラー\n${error.message}`);
  process.exitCode = 1;
}
