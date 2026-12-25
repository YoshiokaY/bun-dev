import { existsSync, watch } from "node:fs";
import path from "node:path";
import { findFiles, partsDir, publicDir, srcDir } from "./config";
import { buildImg } from "./img";
import { cssTask, jsTask, partsTask, runTasks, type Task } from "./tasks";

/** src（共通部分を含む）と htdocs の HTML を監視し、変更に関係する処理だけをやり直す */
export const startWatch = () => {
  let changedFiles = new Set<string>();
  let timer: Timer | undefined;
  let queue: Promise<unknown> = Promise.resolve();

  const rebuild = async () => {
    const files = [...changedFiles];
    changedFiles = new Set();
    const isIn = (dir: string) => (file: string) => file.startsWith(path.join(srcDir, dir) + path.sep);

    // Tailwind が読む HTML をそろえてから、ほかの処理に進む
    if (files.some((file) => !file.startsWith(srcDir + path.sep))) await runTasks([partsTask]);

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
  if (existsSync(partsDir)) {
    watch(partsDir, (_, name) => {
      if (name?.endsWith(".html")) onChange(path.join(partsDir, name));
    });
  }
  watch(publicDir, { recursive: true }, (_, name) => {
    if (name && /\.(html|php)$/.test(name)) onChange(path.join(publicDir, name));
  });
  console.log("[build] ファイルの変更を監視しています");
};
