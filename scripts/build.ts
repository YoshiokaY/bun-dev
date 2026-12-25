/**
 * アセットのビルド
 *   bun scripts/build.ts          本番ビルド
 *   bun scripts/build.ts --watch  監視しながらビルド（ソースマップあり）
 *   bun scripts/build.ts --check  本番ビルドの成否だけを確認（htdocs は書き換えない）
 */
import { rm } from "node:fs/promises";
import { findFiles, isCheck, isWatch, outDir } from "./build/config";
import { allTasks, partsTask, runTasks } from "./build/tasks";
import { startWatch } from "./build/watch";

if (isCheck) {
  const isSuccess = await runTasks(allTasks);
  await rm(outDir, { recursive: true, force: true });
  if (!isSuccess) process.exit(1);
} else if (isWatch) {
  await runTasks([partsTask]);
  startWatch();
  await runTasks(allTasks);
} else {
  // 開発時に出したソースマップを納品物に残さない
  await Promise.all(findFiles(outDir, "**/*.map").map((file) => rm(file)));
  if (!(await runTasks(allTasks))) process.exit(1);
}
