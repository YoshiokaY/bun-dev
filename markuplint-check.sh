#!/bin/bash

# markuplint で HTML を検査する（自動修正はしない）
# エラーがあれば終了コード 1 で終わり、CI を失敗させる
bun run lint:markup:check
