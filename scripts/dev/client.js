// 開発サーバーが HTML に差し込むスクリプト。納品物には含まれない
(() => {
  /** 変更された CSS を読み直す。該当する link がなければ false を返す */
  const refreshCss = (paths) => {
    const links = [...document.querySelectorAll('link[rel~="stylesheet"]')].filter((link) => {
      const url = new URL(link.href);
      return url.origin === location.origin && paths.includes(decodeURIComponent(url.pathname));
    });
    links.forEach((link) => {
      const next = link.cloneNode();
      const url = new URL(link.href);
      url.searchParams.set("dev", Date.now());
      next.href = url.href;
      // 読み込み終わってから古い CSS を外し、ちらつきを防ぐ
      next.addEventListener("load", () => link.remove());
      next.addEventListener("error", () => next.remove());
      link.after(next);
    });
    return links.length > 0;
  };

  const connect = (isReconnect) => {
    const socket = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/__dev`);
    // サーバーを再起動している間の変更を反映する
    socket.addEventListener("open", () => isReconnect && location.reload());
    socket.addEventListener("message", ({ data }) => {
      const { type, paths } = JSON.parse(data);
      if (type === "css" && refreshCss(paths)) return;
      location.reload();
    });
    socket.addEventListener("close", () => setTimeout(() => connect(true), 1000));
  };
  connect(false);
})();
