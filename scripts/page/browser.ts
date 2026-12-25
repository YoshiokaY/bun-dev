import { chromium, firefox, webkit, type Browser, type Page } from "playwright";

export const viewports = [
  { name: "sp", width: 375, height: 812 },
  { name: "pc", width: 1280, height: 800 },
];
export type Viewport = (typeof viewports)[number];

const launchers: Record<string, () => Promise<Browser>> = {
  chrome: () => chromium.launch({ channel: "chrome" }),
  webkit: () => webkit.launch(),
  firefox: () => firefox.launch(),
};

export const launchBrowser = async (name: string) => {
  if (!Object.hasOwn(launchers, name)) throw new Error(`--browser には ${Object.keys(launchers).join("、")} のどれかを指定してください`);
  try {
    return await launchers[name]();
  } catch (error) {
    throw new Error(`${name} を起動できませんでした。入っていない場合は bunx --bun playwright install ${name} で入れてください\n${String(error)}`, { cause: error });
  }
};

/** 遅延読み込みの画像や、画面に入ると表示される要素を出すため、下まで送ってから先頭に戻す */
const settleScript = `(async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  for (let i = 0; i < 100 && i * innerHeight < document.documentElement.scrollHeight; i++) {
    scrollTo({ top: i * innerHeight, behavior: "instant" });
    await wait(50);
  }
  scrollTo({ top: 0, behavior: "instant" });
  const images = [...document.images].filter((img) => !img.complete).map((img) => new Promise((resolve) => {
    img.addEventListener("load", resolve);
    img.addEventListener("error", resolve);
  }));
  await Promise.race([Promise.all([...images, document.fonts.ready]), wait(5000)]);
  await wait(100);
})()`;

/** ページを開き、表示が落ち着いてから use に渡す。onOpen は読み込みを始める前に呼ぶ */
export const withPage = async <T>(browser: Browser, url: string, { width, height }: Viewport, use: (page: Page) => Promise<T>, onOpen?: (page: Page) => void) => {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", locale: "ja-JP" });
  try {
    const page = await context.newPage();
    onOpen?.(page);
    await page.goto(url);
    await page.evaluate(settleScript);
    return await use(page);
  } finally {
    await context.close();
  }
};

export const takeScreenshot = (page: Page) => page.screenshot({ fullPage: true, animations: "disabled" });
