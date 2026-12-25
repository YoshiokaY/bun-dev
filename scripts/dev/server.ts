import { watch } from "node:fs";
import { stat } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { publicDir } from "../build/config";

const clientScript = await Bun.file(path.join(import.meta.dir, "client.js")).text();
const defaultPort = 3000;
const socketPath = "/__dev";
const reloadTopic = "reload";
// 編集した内容がすぐ反映されるように、ブラウザに保存させない
const headers = { "Cache-Control": "no-store" };

const textResponse = (message: string, status: number) => new Response(message, { status, headers: { ...headers, "Content-Type": "text/plain;charset=utf-8" } });

/** </body> の直前に更新用スクリプトを差し込む。文字コードを壊さないよう、バイト列のまま扱う */
const injectClient = (html: Buffer) => {
  const script = Buffer.from(`<script>${clientScript}</script>`);
  const index = html.lastIndexOf("</body>");
  return index === -1 ? Buffer.concat([html, script]) : Buffer.concat([html.subarray(0, index), script, html.subarray(index)]);
};

const serveFile = async (url: URL) => {
  let pathname: string;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return textResponse("URL の形式が正しくありません", 400);
  }

  let file = path.join(publicDir, pathname);
  if (pathname.includes("\0") || (file !== publicDir && !file.startsWith(publicDir + path.sep))) return textResponse("表示できない場所です", 403);

  let info = await stat(file).catch(() => null);
  if (info?.isDirectory()) {
    // 末尾の / がないと、ページ内の相対パスがずれる
    if (!pathname.endsWith("/")) return new Response(null, { status: 302, headers: { ...headers, Location: `${url.pathname}/${url.search}` } });
    file = path.join(file, "index.html");
    info = await stat(file).catch(() => null);
  }
  if (!info?.isFile()) return textResponse(`ファイルが見つかりません: ${pathname}`, 404);

  const content = Bun.file(file);
  if (path.extname(file) !== ".html") return new Response(content, { headers });
  return new Response(injectClient(Buffer.from(await content.bytes())), { headers: { ...headers, "Content-Type": "text/html;charset=utf-8" } });
};

const listen = (port: number) =>
  Bun.serve({
    port,
    // 同じネットワークのスマホからも見られるようにする
    hostname: "0.0.0.0",
    fetch(request, server) {
      const url = new URL(request.url);
      if (url.pathname !== socketPath) return serveFile(url);
      return server.upgrade(request) ? undefined : textResponse("WebSocket 専用の URL です", 400);
    },
    websocket: {
      open: (socket) => void socket.subscribe(reloadTopic),
      message: () => {},
    },
  });

/**
 * localhost だけで待ち受けている別のサーバーがあるか。
 * この場合は同じ番号でも起動できてしまい、ブラウザには別のサーバーの画面が出る
 */
const isUsedOnLocalhost = async (port: number) => {
  const attempts = ["127.0.0.1", "::1"].map(async (hostname) => {
    const socket = await Bun.connect({ hostname, port, socket: { data: () => {} } });
    socket.end();
  });
  return Promise.any(attempts).then(
    () => true,
    () => false
  );
};

/** ポートが使われていたら、次の番号を試す */
const listenOnFreePort = async () => {
  for (let port = defaultPort; port < defaultPort + 10; port++) {
    if (await isUsedOnLocalhost(port)) continue;
    try {
      return listen(port);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EADDRINUSE") throw error;
    }
  }
  throw new Error(`ポート ${defaultPort}〜${defaultPort + 9} がすべて使われています`);
};

/** htdocs を配信し、HTML・CSS・JS が変わったらブラウザに知らせる */
export const startServer = async () => {
  const server = await listenOnFreePort();
  const changedPaths = new Set<string>();
  let timer: Timer | undefined;

  watch(publicDir, { recursive: true }, (_, name) => {
    if (!name || !/\.(html|css|js)$/.test(name)) return;
    changedPaths.add(`/${name.split(path.sep).join("/")}`);
    clearTimeout(timer);
    timer = setTimeout(() => {
      const paths = [...changedPaths];
      changedPaths.clear();
      // CSS だけの変更なら、画面を読み直さずに CSS を差し替える
      const type = paths.every((file) => file.endsWith(".css")) ? "css" : "reload";
      server.publish(reloadTopic, JSON.stringify({ type, paths }));
    }, 50);
  });

  const lanAddresses = Object.values(networkInterfaces())
    .flatMap((addresses) => addresses ?? [])
    .filter(({ family, internal }) => family === "IPv4" && !internal)
    .map(({ address }) => address);

  return {
    localUrl: `http://localhost:${server.port}`,
    lanUrls: lanAddresses.map((address) => `http://${address}:${server.port}`),
  };
};
