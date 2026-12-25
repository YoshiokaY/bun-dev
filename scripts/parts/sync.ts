import path from "node:path";
import { findFiles, InputError, isRelativePath, partsDir, publicDir } from "../build/config";
import { markCurrentLinks, toRelativeLinks } from "./link";

/** 目印: <!-- part:header --> 〜 <!-- /part:header --> */
const markerPattern = /<!--\s*(\/?)part:\s*([\w-]+)\s*-->/g;

type Parts = Map<string, string>;

/** src/_parts の HTML を、ファイル名（拡張子なし）で引けるように読み込む */
export const loadParts = async (): Promise<Parts> => {
  const files = findFiles(partsDir, "*.html");
  return new Map(await Promise.all(files.map(async (file) => [path.basename(file, ".html"), await Bun.file(file).text()] as const)));
};

const renderPart = (parts: Parts, name: string, page: string) => {
  const part = parts.get(name);
  if (part === undefined) throw new InputError(`src/_parts/${name}.html がありません`);
  if (part.search(markerPattern) !== -1) throw new InputError(`src/_parts/${name}.html の中では、ほかの共通部分を使えません`);
  const html = markCurrentLinks(part, page);
  return isRelativePath ? toRelativeLinks(html, page) : html;
};

/** 目印の間を共通部分の内容に入れ替える。目印の外は変えない */
export const applyParts = (html: string, page: string, parts: Parts) => {
  const newline = html.includes("\r\n") ? "\r\n" : "\n";
  const markers = [...html.matchAll(markerPattern)];
  let result = "";
  let position = 0;

  for (let i = 0; i < markers.length; i += 2) {
    const [start, end] = [markers[i], markers[i + 1]];
    const name = start[2];
    if (start[1] || !end?.[1] || end[2] !== name) {
      const line = html.slice(0, start.index).split("\n").length;
      throw new InputError(`${line}行目の ${start[0]} に対応する${start[1] ? "開始" : "終了"}の目印がありません`);
    }
    const before = html.slice(html.lastIndexOf("\n", start.index) + 1, start.index);
    const indent = /^[ \t]*$/.test(before) ? before : "";
    const content = renderPart(parts, name, page).trimEnd();
    const lines = content ? content.split(/\r?\n/).map((line) => (line ? indent + line : line)) : [];
    result += html.slice(position, start.index) + [start[0], ...lines, indent + end[0]].join(newline);
    position = end.index + end[0].length;
  }
  return result + html.slice(position);
};

/** 目印のあるページを共通部分にそろえ、違いのあったページを返す。isDryRun なら書き換えない */
export const syncParts = async ({ isDryRun = false } = {}) => {
  const parts = await loadParts();
  const changedPages: string[] = [];
  const errors: string[] = [];

  for (const file of findFiles(publicDir, "**/*.{html,php}")) {
    const page = path.relative(publicDir, file).split(path.sep).join("/");
    const bytes = Buffer.from(await Bun.file(file).bytes());
    // 目印のないページには触れない（UTF-8 以外のページもある）
    if (!bytes.includes("part:")) continue;
    try {
      const html = bytes.toString("utf8");
      if (html.search(markerPattern) === -1) continue;
      if (!Buffer.from(html).equals(bytes)) throw new InputError("文字コードが UTF-8 ではないため、共通部分を使えません");
      const next = applyParts(html, page, parts);
      if (next === html) continue;
      if (!isDryRun) await Bun.write(file, next);
      changedPages.push(page);
    } catch (error) {
      if (!(error instanceof InputError)) throw error;
      errors.push(`htdocs/${page}: ${error.message}`);
    }
  }
  if (errors.length > 0) throw new InputError(errors.join("\n"));
  return changedPages;
};
