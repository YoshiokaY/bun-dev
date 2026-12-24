/**
 * アセットのビルド
 *   bun scripts/build.ts          本番ビルド
 *   bun scripts/build.ts --watch  監視しながらビルド（ソースマップあり）
 */
import { watch } from "node:fs";
import { rm } from "node:fs/promises";
import path from "node:path";
import { Exception as SassException } from "sass";
import { findFiles, isWatch, outDir, publicDir, srcDir } from "./build/config";
import { buildCss } from "./build/css";
import { buildImg } from "./build/img";
import { buildJs } from "./build/js";

type Task = { name: string; run: () => Promise<void> };

/** 書き間違いによるエラーは、内部の呼び出し履歴を除いて要点だけを表示する */
const formatError = (error: unknown): string => {
  if (error instanceof SassException) return error.message;
  if (error instanceof AggregateError) return error.errors.map((e) => Bun.inspect(e)).join("\n");
  return Bun.inspect(error);
};

/** タスクを並行で実行し、すべて成功したら true を返す */
const runTasks = async (tasks: Task[]) => {
  const start = performance.now();
  const results = await Promise.allSettled(tasks.map(({ run }) => run()));
  results.forEach((result, i) => {
    if (result.status === "rejected") console.error(`[build] ${tasks[i].name} でエラー\n${formatError(result.reason)}`);
  });
  const isSuccess = results.every(({ status }) => status === "fulfilled");
  if (isSuccess) console.log(`[build] ${tasks.map(({ name }) => name).join(", ")} 完了（${Math.round(performance.now() - start)}ms）`);
  return isSuccess;
};

const jsTask: Task = { name: "js", run: buildJs };
const cssTask: Task = { name: "css", run: buildCss };
const allTasks: Task[] = [jsTask, cssTask, { name: "img", run: () => buildImg() }];

const startWatch = () => {
  let changedFiles = new Set<string>();
  let timer: Timer | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  const rebuild = async () => {
    const files = [...changedFiles];
    changedFiles = new Set();
    const isIn = (dir: string) => (file: string) => file.startsWith(path.join(srcDir, dir) + path.sep);

    const tasks: Task[] = [];
    if (files.some(isIn("js"))) tasks.push(jsTask);
    // Tailwind は HTML と JS のクラス名も読むので、画像以外の変更では CSS も作り直す
    if (files.some((file) => !isIn("img")(file))) tasks.push(cssTask);
    const images = files.filter(isIn("img"));
    if (images.length > 0) {
      const existing = findFiles(path.join(srcDir, "img"), "**/*.{jpg,jpeg,png,gif,svg}").filter((file) => images.includes(file));
      if (existing.length > 0) tasks.push({ name: "img", run: () => buildImg(existing) });
    }
    if (tasks.length > 0) await runTasks(tasks);
  };

  const onChange = (file: string) => {
    changedFiles.add(file);
    clearTimeout(timer);
    timer = setTimeout(() => {
      queue = queue.then(rebuild);
    }, 50);
  };

  watch(srcDir, { recursive: true }, (_, name) => {
    if (name) onChange(path.join(srcDir, name));
  });
  watch(publicDir, { recursive: true }, (_, name) => {
    if (name && /\.(html|php)$/.test(name)) onChange(path.join(publicDir, name));
  });
  console.log("[build] ファイルの変更を監視しています");
};

if (isWatch) {
  startWatch();
  await runTasks(allTasks);
} else {
  // 開発時に出したソースマップを納品物に残さない
  await Promise.all(findFiles(outDir, "**/*.map").map((file) => rm(file)));
  if (!(await runTasks(allTasks))) process.exit(1);
}
