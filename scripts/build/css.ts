import path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/postcss";
import autoprefixer from "autoprefixer";
import postcss from "postcss";
import * as sass from "sass";
import { SourceMapConsumer, SourceMapGenerator, type RawSourceMap } from "source-map-js";
import { findFiles, isWatch, outDir, rootDir, shouldMinify, srcDir, writeIfChanged } from "./config";

/**
 * PostCSS のソースマップに Sass のソースマップを合成する。
 * Tailwind のプラグインは前段のソースマップを引き継がないので、
 * そのままだと開発者ツールで `_top.scss` などの元ファイルにたどり着けない。
 */
const mergeSourceMap = (postcssMap: string, sassMap: RawSourceMap, inputFile: string, outputDir: string) => {
  const toRelative = (file: string) => path.relative(outputDir, file);
  const generator = SourceMapGenerator.fromSourceMap(new SourceMapConsumer(JSON.parse(postcssMap)));
  const sources = sassMap.sources.map((source) => toRelative(fileURLToPath(source)));
  generator.applySourceMap(new SourceMapConsumer({ ...sassMap, sources }), toRelative(inputFile));
  return generator.toString();
};

const buildCssFile = async (inputFile: string) => {
  const outputFile = path.join(outDir, "css", `${path.basename(inputFile, ".scss")}.css`);

  const compiled = await sass.compileAsync(inputFile, {
    style: "expanded",
    loadPaths: [path.join(rootDir, "node_modules")],
    sourceMap: isWatch,
    sourceMapIncludeSources: true,
  });

  // 最適化するとソースマップの対応がずれるため、監視時は最適化も圧縮もしない
  const optimize = isWatch ? false : { minify: shouldMinify };
  const result = await postcss([autoprefixer(), tailwindcss({ base: rootDir, optimize })]).process(compiled.css, {
    from: inputFile,
    to: outputFile,
    map: isWatch ? { inline: false, prev: false } : false,
  });

  await writeIfChanged(outputFile, result.css);
  if (result.map && compiled.sourceMap) {
    const map = mergeSourceMap(result.map.toString(), compiled.sourceMap as unknown as RawSourceMap, inputFile, path.dirname(outputFile));
    await writeIfChanged(`${outputFile}.map`, map);
  }
};

/** src/_assets/css 配下の SCSS（_ で始まるファイルを除く）を CSS にする */
export const buildCss = async () => {
  const files = findFiles(path.join(srcDir, "css"), "**/*.scss").filter((file) => !path.basename(file).startsWith("_"));
  await Promise.all(files.map(buildCssFile));
};
