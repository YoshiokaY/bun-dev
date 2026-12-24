import path from "node:path";
import { findFiles, isWatch, outDir, shouldMinify, srcDir, writeIfChanged } from "./config";

/** ソースマップ内のパスは実行フォルダが基準になるので、出力先からの相対パスに直す */
const fixSourcePaths = (map: string, outputDir: string) => {
  const json = JSON.parse(map) as { sources: string[] };
  return JSON.stringify({ ...json, sources: json.sources.map((source) => path.relative(outputDir, path.resolve(source))) });
};

/** src/_assets/js 直下の JS/TS をまとめて出力する。型チェックは `bun run typecheck` で行う */
export const buildJs = async () => {
  const entrypoints = findFiles(path.join(srcDir, "js"), "*.{js,ts}").filter((file) => !file.endsWith(".d.ts"));
  if (entrypoints.length === 0) return;

  const outJsDir = path.join(outDir, "js");
  const result = await Bun.build({
    entrypoints,
    target: "browser",
    format: "iife",
    minify: shouldMinify,
    sourcemap: isWatch ? "linked" : "none",
    define: { "process.env.NODE_ENV": JSON.stringify(isWatch ? "development" : "production") },
  });

  // outdir を渡すと毎回書き込まれるため、内容が変わったファイルだけを自分で書き出す
  await Promise.all(
    result.outputs.map(async (output) => {
      const text = await output.text();
      const content = output.kind === "sourcemap" ? fixSourcePaths(text, outJsDir) : text;
      await writeIfChanged(path.join(outJsDir, path.basename(output.path)), content);
    })
  );
};
