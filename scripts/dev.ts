/**
 * 開発サーバー
 *   bun scripts/dev.ts               監視しながらビルドし、ブラウザで表示する
 *   bun scripts/dev.ts --serve-only  ビルドせず、今の htdocs を表示する
 *   --no-open を付けると、ブラウザを自動で開かない
 */
import { allTasks, partsTask, runTasks } from "./build/tasks";
import { startWatch } from "./build/watch";
import { openBrowser } from "./dev/open";
import { startServer } from "./dev/server";

if (!process.argv.includes("--serve-only")) {
  await runTasks([partsTask]);
  startWatch();
  await runTasks(allTasks);
}

const { localUrl, lanUrls } = await startServer();
console.log(`[dev] この端末  : ${localUrl}`);
lanUrls.forEach((url) => console.log(`[dev] スマホなど: ${url}（同じネットワークの端末から見られます）`));

if (!process.argv.includes("--no-open")) openBrowser(localUrl);
