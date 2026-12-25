/**
 * src/_templates/page.html から新しいページを作る
 *   bun scripts/new.ts about/company --title="会社概要"   htdocs/about/company/index.html を作る
 *   bun scripts/new.ts about/map.html --title="地図"      ファイル名を指定して作る
 *   --description="説明文" を付けると、meta description も入る
 */
import path from "node:path";
import { parseArgs } from "node:util";
import { assetsPath, InputError, isRelativePath, publicDir, templatesDir, writeIfChanged } from "./build/config";
import { toSitePath } from "./page/files";
import { toRelativeLinks } from "./parts/link";
import { applyParts, loadParts } from "./parts/sync";

const toPage = (input: string) => {
  const sitePath = toSitePath(input);
  const page = sitePath.endsWith(".html") ? sitePath : path.posix.join(sitePath, "index.html");
  if (page.startsWith("../") || page.startsWith("/")) throw new InputError("htdocs の外には作れません");
  if (page.startsWith(`${assetsPath}/`)) throw new InputError(`${assetsPath} はビルド結果の場所なので、ページは作れません`);
  if (/[\s?#%]/.test(page)) throw new InputError("パスに空白と ? # % は使えません");
  return page;
};

const main = async () => {
  const { values, positionals } = parseArgs({
    options: { title: { type: "string" }, description: { type: "string" } },
    allowPositionals: true,
  });
  if (positionals.length !== 1 || !values.title) throw new InputError('使い方: bun run new about/company --title="会社概要" [--description="説明文"]');

  const page = toPage(positionals[0]);
  const file = path.join(publicDir, page);
  if (await Bun.file(file).exists()) throw new InputError(`htdocs/${page} はすでにあります`);

  const { title, description } = values;
  const template = await Bun.file(path.join(templatesDir, "page.html")).text();
  const filled = template
    .split("\n")
    // 説明文がなければ、空の meta を残さない
    .filter((line) => description || !line.includes("{{description}}"))
    .join("\n")
    .replace(/\{\{(title|description)\}\}/g, (_, key: string) => Bun.escapeHTML((key === "title" ? title : description) ?? ""));

  const html = isRelativePath ? toRelativeLinks(filled, page) : filled;
  await writeIfChanged(file, applyParts(html, page, await loadParts()));
  console.log(`[new] htdocs/${page} を作りました（URL: /${page.replace(/(^|\/)index\.html$/, "$1")}）`);
};

try {
  await main();
} catch (error) {
  console.error(`[new] ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
