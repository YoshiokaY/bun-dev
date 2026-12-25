/**
 * アセットのビルド
 *   bun scripts/build.ts          本番ビルド
 *   bun scripts/build.ts --watch  監視しながらビルド（ソースマップあり）
 */
import { rm } from "node:fs/promises";
import { findFiles, isWatch, outDir } from "./build/config";
import { allTasks, runTasks } from "./build/tasks";
import { startWatch } from "./build/watch";

if (isWatch) {
  startWatch();
  await runTasks(allTasks);
} else {
  // 開発時に出したソースマップを納品物に残さない
  await Promise.all(findFiles(outDir, "**/*.map").map((file) => rm(file)));
  if (!(await runTasks(allTasks))) process.exit(1);
}
