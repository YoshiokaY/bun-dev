import { rm } from "node:fs/promises";
import path from "node:path";
import type { AxeResults } from "axe-core";
import type { Browser, Page } from "playwright";
import { outDir, publicDir, rootDir, writeIfChanged } from "../build/config";
import { takeScreenshot, viewports, withPage, type Viewport } from "./browser";
import { imageName, listPages, mapParallel, screenDir, servePages } from "./files";

const axeDir = path.join(rootDir, "node_modules/axe-core");
const loadAxeScript = async () => {
  const [source, locale] = await Promise.all([Bun.file(path.join(axeDir, "axe.min.js")).text(), Bun.file(path.join(axeDir, "locales/ja.json")).text()]);
  return `${source};axe.configure({ locale: ${locale} });`;
};

/** ページ全体が横にはみ出していれば、原因になりうる要素を返す */
const overflowScript = `(() => {
  const { scrollWidth, clientWidth } = document.documentElement;
  if (scrollWidth <= clientWidth) return null;
  const elements = [...document.body.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().right > clientWidth + 1);
  const names = elements.slice(0, 3).map((el) => el.tagName.toLowerCase() + [...el.classList].map((name) => "." + name).join(""));
  return "横に " + (scrollWidth - clientWidth) + "px はみ出しています: " + (names.join("、") || "原因の要素は不明");
})()`;

/** JS のエラーと、サイト内のファイルの読み込み失敗を記録する */
const watchErrors = (page: Page, origin: string, problems: string[]) => {
  page.on("pageerror", (error) => problems.push(`JS の例外: ${error.message}`));
  page.on("console", (message) => {
    // 読み込みの失敗は下の response で URL つきで記録する
    if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) problems.push(`console.error: ${message.text()}`);
  });
  page.on("response", (response) => {
    const url = new URL(response.url());
    // favicon はブラウザが自動で探すだけなので、なくても問題にしない
    if (response.status() >= 400 && url.origin === origin && url.pathname !== "/favicon.ico") problems.push(`読み込みの失敗（${response.status()}）: ${url.pathname}`);
  });
};

const checkAccessibility = async (page: Page, axeScript: string) => {
  await page.evaluate(axeScript);
  const { violations } = await page.evaluate<AxeResults>(`axe.run({ resultTypes: ["violations"] })`);
  return violations
    .filter(({ impact }) => impact === "critical" || impact === "serious")
    .map(({ id, help, nodes }) => {
      const details = nodes.slice(0, 3).map(({ target, any, all, none }) => `\n      ${target.join(" ")}: ${[...any, ...all, ...none][0]?.message ?? ""}`);
      const rest = nodes.length > details.length ? `\n      ほか ${nodes.length - details.length} か所` : "";
      return `アクセシビリティ（${id}）: ${help}${details.join("")}${rest}`;
    });
};

/** 全ページを SP と PC の幅で開いて調べ、画像を保存する。問題がなければ true を返す */
export const checkPages = async (browser: Browser, filters: string[], browserName: string) => {
  const pages = listPages(publicDir, filters);
  if (pages.length === 0) throw new Error("確認する HTML が htdocs に見つかりません");

  const imageDir = path.join(screenDir, browserName);
  await rm(imageDir, { recursive: true, force: true });
  const axeScript = await loadAxeScript();
  const server = servePages(publicDir, outDir);
  const origin = server.url.origin;

  const checkPage = async ({ page: name, viewport }: { page: string; viewport: Viewport }) => {
    const problems: string[] = [];
    const inspect = async (page: Page) => {
      await writeIfChanged(path.join(imageDir, imageName(name, viewport.name)), await takeScreenshot(page));
      const overflow = await page.evaluate<string | null>(overflowScript);
      if (overflow) problems.push(overflow);
      problems.push(...(await checkAccessibility(page, axeScript)));
    };
    try {
      await withPage(browser, `${origin}/${encodeURI(name)}`, viewport, inspect, (page) => watchErrors(page, origin, problems));
    } catch (error) {
      problems.push(`確認できませんでした: ${String(error)}`);
    }
    return { label: `${name}（${viewport.name} ${viewport.width}px）`, problems: [...new Set(problems)] };
  };

  try {
    const results = await mapParallel(
      pages.flatMap((page) => viewports.map((viewport) => ({ page, viewport }))),
      checkPage
    );
    results.forEach(({ label, problems }) => console.log(problems.length === 0 ? `[page] ✔ ${label}` : `[page] ✖ ${label}\n${problems.map((problem) => `    - ${problem}`).join("\n")}`));
    const failed = results.filter(({ problems }) => problems.length > 0).length;
    console.log(`[page] ${failed === 0 ? "問題なし" : `${results.length}件中 ${failed}件に問題があります`}。画像: ${path.relative(rootDir, imageDir)}/`);
    return failed === 0;
  } finally {
    await server.stop(true);
  }
};
