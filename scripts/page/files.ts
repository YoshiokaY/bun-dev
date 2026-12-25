import path from "node:path";
import { assetsPath, findFiles, rootDir } from "../build/config";

/** 画像の保存先（Git の対象外） */
export const screenDir = path.join(rootDir, ".screen");

/** 引数で渡されたパスを、htdocs からのパスにそろえる（htdocs/about/ と /about/ は、どちらも about/） */
export const toSitePath = (input: string) => path.posix.normalize(input.replaceAll("\\", "/")).replace(/^(\.?\/)?(htdocs(\/|$))?/, "");

/** dir の中の HTML を、dir からの相対パスで返す。filters があれば、一致するファイルかフォルダに絞る */
export const listPages = (dir: string, filters: string[]) => {
  const targets = filters.map(toSitePath);
  return findFiles(dir, "**/*.html")
    .map((file) => path.relative(dir, file).split(path.sep).join("/"))
    .filter((page) => targets.length === 0 || targets.some((target) => page === target || page.startsWith(target === "" || target.endsWith("/") ? target : `${target}/`)));
};

/** about/index.html → about/index-sp.png */
export const imageName = (page: string, ...suffixes: string[]) => `${[page.replace(/\.html$/, ""), ...suffixes].join("-")}.png`;

const joinInside = (dir: string, name: string) => {
  const file = path.join(dir, name);
  return file.startsWith(dir + path.sep) ? file : null;
};

/** dir をこの端末だけに配信する。assetsDir を渡すと、ビルド結果はそちらを優先する */
export const servePages = (dir: string, assetsDir?: string) =>
  Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const pathname = decodeURIComponent(new URL(request.url).pathname);
      const name = pathname.endsWith("/") ? `${pathname}index.html` : pathname;
      const prefix = `/${assetsPath}/`;
      const files = [assetsDir && name.startsWith(prefix) ? joinInside(assetsDir, name.slice(prefix.length)) : null, joinInside(dir, name)];
      for (const file of files) {
        if (file && (await Bun.file(file).exists())) return new Response(Bun.file(file));
      }
      return new Response("Not Found", { status: 404 });
    },
  });

/** items を最大4件ずつ並行で処理し、元の順番で結果を返す */
export const mapParallel = async <T, R>(items: T[], run: (item: T) => Promise<R>) => {
  const results: R[] = [];
  const entries = items.entries();
  const worker = async () => {
    for (const [i, item] of entries) results[i] = await run(item);
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  return results;
};
