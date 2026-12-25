import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { $ } from "bun";
import pixelmatch from "pixelmatch";
import type { Browser } from "playwright";
import { PNG } from "pngjs";
import { outDir, publicDir, rootDir, writeIfChanged } from "../build/config";
import { takeScreenshot, viewports, withPage, type Viewport } from "./browser";
import { imageName, listPages, mapParallel, screenDir, servePages } from "./files";

const imageDir = path.join(screenDir, "diff");

/** HEAD が base から分かれた時点のコミット。base がその後に進んでいても、その変更は差分に含めない */
const findBaseCommit = async (base: string) => {
  const result = await $`git merge-base HEAD ${base}`.cwd(rootDir).quiet().nothrow();
  if (result.exitCode !== 0) throw new Error(`比べる相手 ${base} が見つかりません。--base=<ブランチ> で指定してください`);
  return result.text().trim();
};

/** commit の内容を dir に取り出し、その時点の依存とスクリプトでビルドする */
const buildCommit = async (commit: string, dir: string) => {
  const archive = path.join(dir, "source.tar");
  const siteDir = path.join(dir, "site");
  await $`git archive --prefix=site/ -o ${archive} ${commit}`.cwd(rootDir).quiet();
  await $`tar -xf source.tar`.cwd(dir).quiet();
  await $`${process.execPath} install --frozen-lockfile`.cwd(siteDir).quiet();
  await $`${process.execPath} scripts/build.ts`.cwd(siteDir).quiet();
  return path.join(siteDir, "htdocs");
};

/** 大きさが違う画像を比べられるように、右と下を透明で埋める */
const pad = (image: PNG, width: number, height: number) => {
  const padded = new PNG({ width, height });
  PNG.bitblt(image, padded, 0, 0, image.width, image.height, 0, 0);
  return padded;
};

/** 見た目が同じなら null、違えば差分の画像と、違う画素の割合を返す */
const compareImages = (before: Buffer, after: Buffer) => {
  if (before.equals(after)) return null;
  const images = [PNG.sync.read(before), PNG.sync.read(after)];
  const width = Math.max(...images.map((image) => image.width));
  const height = Math.max(...images.map((image) => image.height));
  const [a, b] = images.map((image) => pad(image, width, height));
  const diff = new PNG({ width, height });
  const count = pixelmatch(a.data, b.data, diff.data, width, height);
  return count === 0 ? null : { image: PNG.sync.write(diff), ratio: count / (width * height) };
};

/** 今の内容と base の見た目を比べ、違うページの画像を保存する。違いがあっても失敗にはしない */
export const diffPages = async (browser: Browser, filters: string[], base: string) => {
  const commit = await findBaseCommit(base);
  const tempDir = await mkdtemp(path.join(tmpdir(), "bun-dev-diff-"));
  const servers: Bun.Server<undefined>[] = [];
  try {
    const baseDir = await buildCommit(commit, tempDir).catch((error: unknown) => {
      const detail = error instanceof $.ShellError ? error.stderr.toString() : String(error);
      throw new Error(`比べる相手（${commit.slice(0, 7)}）をビルドできませんでした\n${detail}`, { cause: error });
    });
    const beforePages = listPages(baseDir, filters);
    const afterPages = listPages(publicDir, filters);
    if (beforePages.length + afterPages.length === 0) throw new Error("比べる HTML が htdocs に見つかりません");

    const beforeServer = servePages(baseDir);
    const afterServer = servePages(publicDir, outDir);
    servers.push(beforeServer, afterServer);
    await rm(imageDir, { recursive: true, force: true });

    const comparePage = async ({ page, viewport }: { page: string; viewport: Viewport }) => {
      const [before, after] = await Promise.all([beforeServer, afterServer].map((server) => withPage(browser, new URL(encodeURI(page), server.url).href, viewport, takeScreenshot)));
      const diff = compareImages(before, after);
      if (!diff) return false;
      const save = (suffix: string, image: Buffer) => writeIfChanged(path.join(imageDir, imageName(page, viewport.name, suffix)), image);
      await Promise.all([save("before", before), save("after", after), save("diff", diff.image)]);
      console.log(`[diff] 変更: ${page}（${viewport.name} ${viewport.width}px） ${(diff.ratio * 100).toFixed(2)}%`);
      return true;
    };

    const commonPages = afterPages.filter((page) => beforePages.includes(page));
    const results = await mapParallel(
      commonPages.flatMap((page) => viewports.map((viewport) => ({ page, viewport }))),
      comparePage
    );
    afterPages.filter((page) => !beforePages.includes(page)).forEach((page) => console.log(`[diff] 追加: ${page}`));
    beforePages.filter((page) => !afterPages.includes(page)).forEach((page) => console.log(`[diff] 削除: ${page}`));

    const changed = results.filter(Boolean).length;
    const summary = changed === 0 ? "見た目の違いなし" : `見た目が変わったのは ${changed}件。意図した変更か確認してください。画像: ${path.relative(rootDir, imageDir)}/`;
    console.log(`[diff] ${base}（${commit.slice(0, 7)}）と${results.length}件を比較: ${summary}`);
    return true;
  } finally {
    await Promise.all(servers.map((server) => server.stop(true)));
    await rm(tempDir, { recursive: true, force: true });
  }
};
