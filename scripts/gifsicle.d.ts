// gifsicle は型定義を配布していない。既定のエクスポートは実行ファイルのパス
declare module "gifsicle" {
  const binaryPath: string;
  export default binaryPath;
}
