const commands: Partial<Record<NodeJS.Platform, string[]>> = {
  darwin: ["open"],
  linux: ["xdg-open"],
  win32: ["cmd", "/c", "start", ""],
};

/** 既定のブラウザで URL を開く。開けなくても開発サーバーは続ける */
export const openBrowser = (url: string) => {
  const command = commands[process.platform];
  if (!command) return;
  try {
    Bun.spawn([...command, url], { stdout: "ignore", stderr: "ignore" });
  } catch {
    console.log("[dev] ブラウザを開けませんでした。上の URL を開いてください");
  }
};
