import { Exception as SassException } from "sass";
import { syncParts } from "../parts/sync";
import { InputError } from "./config";
import { buildCss } from "./css";
import { buildImg } from "./img";
import { buildJs } from "./js";

export type Task = { name: string; run: () => Promise<void> };

/** 書き間違いによるエラーは、内部の呼び出し履歴を除いて要点だけを表示する */
const formatError = (error: unknown): string => {
  if (error instanceof SassException || error instanceof InputError) return error.message;
  if (error instanceof AggregateError) return error.errors.map((e) => Bun.inspect(e)).join("\n");
  return Bun.inspect(error);
};

/** タスクを並行で実行し、すべて成功したら true を返す */
export const runTasks = async (tasks: Task[]) => {
  const start = performance.now();
  const results = await Promise.allSettled(tasks.map(({ run }) => run()));
  results.forEach((result, i) => {
    if (result.status === "rejected") console.error(`[build] ${tasks[i].name} でエラー\n${formatError(result.reason)}`);
  });
  const isSuccess = results.every(({ status }) => status === "fulfilled");
  if (isSuccess) console.log(`[build] ${tasks.map(({ name }) => name).join(", ")} 完了（${Math.round(performance.now() - start)}ms）`);
  return isSuccess;
};

/** htdocs の HTML を書き換えるので、開発時（監視中）だけ使う */
export const partsTask: Task = { name: "parts", run: async () => void (await syncParts()) };
export const jsTask: Task = { name: "js", run: buildJs };
export const cssTask: Task = { name: "css", run: buildCss };
export const allTasks: Task[] = [jsTask, cssTask, { name: "img", run: () => buildImg() }];
