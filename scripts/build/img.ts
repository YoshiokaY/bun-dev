import path from "node:path";
import gifsicle from "gifsicle";
import { optimize } from "svgo";
import { findFiles, outDir, shouldCompressImages, shouldConvertToWebP, srcDir, writeIfChanged } from "./config";

const imgDir = path.join(srcDir, "img");

const compress = async (file: string, ext: string): Promise<string | Uint8Array> => {
  switch (ext) {
    case ".jpg":
    case ".jpeg":
      return new Bun.Image(file).jpeg({ quality: 80, progressive: true }).bytes();
    case ".png":
      return new Bun.Image(file).png({ palette: true, compressionLevel: 9 }).bytes();
    case ".gif":
      // Bun.Image は GIF を書き出せない
      return Bun.$`${gifsicle} --no-warnings --no-app-extensions --interlace --optimize=1 ${file}`.quiet().then(({ stdout }) => stdout);
    default:
      // Bun.Image は SVG に対応していない。viewBox は SVGO 4 の標準設定で残る
      return optimize(await Bun.file(file).text(), { path: file }).data;
  }
};

const buildImage = async (file: string) => {
  const ext = path.extname(file);
  const outputFile = path.join(outDir, "img", path.relative(imgDir, file));

  if (shouldConvertToWebP && [".jpg", ".jpeg", ".png"].includes(ext)) {
    const webp = await new Bun.Image(file).webp({ quality: 75 }).bytes();
    await writeIfChanged(outputFile.slice(0, -ext.length) + ".webp", webp);
    return;
  }

  const original = await Bun.file(file).bytes();
  const compressed = shouldCompressImages ? Buffer.from(await compress(file, ext)) : original;
  // 圧縮して大きくなった場合は元の画像を使う
  await writeIfChanged(outputFile, compressed.length < original.length ? compressed : original);
};

/** src/_assets/img 配下の画像を出力する。files を渡すとその画像だけを処理する */
export const buildImg = async (files = findFiles(imgDir, "**/*.{jpg,jpeg,png,gif,svg}")) => {
  await Promise.all(files.map(buildImage));
};
