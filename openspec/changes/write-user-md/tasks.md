# Tasks

## 1. 说明与核对

- [x] 1.1 在 `scripts/check-boundaries.mjs` 中读取仓库根的 `user.md`。缺少该文件、缺少「项目介绍」「下载」「初次启动」「测试」「数据」任一标题，或正文含 `http://` / `https://` 时，脚本必须失败。完成标准：当前还没有 `user.md` 时，`node scripts/check-boundaries.mjs` 以非零退出。`src` 与 `tests` 里的 TypeScript 仍然不得出现 `user.md` 字符串。
- [x] 1.2 撰写仓库根的中文 `user.md`，只写给人读的说明，不改分拣、数据库和 `D:\workplace\FileManager`。下载一节写本机项目目录和 `pnpm install`，并写明没有安装包。初次启动写 `pnpm dev`、窗口标题「分拣匣」、监视目录、归档根目录，以及 Electron 需要 SQLite 原生模块、测试可在 Node 侧使用自带 SQLite。测试一节写 `pnpm test` 和 `pnpm check`。数据一节写 `sortbox-fork` 下的 `filing\filing.db`、不使用 `Sortbox\sortbox`、移动记录的来源与命中或新建、留下的原因，并写明本文件不被程序读取，也不是习惯或预设。项目介绍写本机分拣、文件夹复用、没有预设，以及安装包、压缩包、图片、音频、视频、表格、文档和证据不足时留在原地。完成标准：`pnpm check` 通过。

## Workflow follow-up

- 实现完成并经过审阅后，再归档本变更。
- 不实现、不归档 `agent-nature-presets`。
