# Design

## Context

见 `proposal.md` 的 Why。仓库根现在没有 `user.md`，也没有 `README.md`，目录本身还不是 Git 仓库。`package.json` 的 `private` 为 true，没有安装包脚本。

程序名是 `SortboxFork`，窗口标题是「分拣匣」。初始化要填写监视目录和归档根目录，之后 `pnpm dev` 打开的窗口才能整理。数据库由 `dataDirFromUserData` 放在 Electron `userData` 下的 `filing/filing.db`；应用名对应的用户数据目录是 `sortbox-fork`。参考实现的 `%APPDATA%\Sortbox\sortbox` 会被拒绝。

`scripts/check-boundaries.mjs` 已经禁止 `src` 和 `tests` 里的 TypeScript 出现 `user.md` 这个字符串，用来挡住习惯文件入口。测试命令是 `pnpm test`，完整检查是 `pnpm check`。Electron 窗口需要适用于该运行时的 SQLite 原生模块；Node 跑测试时，原生模块不可用会改用 Node 自带的 SQLite。

## Goals / Non-Goals

**Goals:**

- 用仓库根的一份中文 Markdown 覆盖规格里的五节。
- 让 `pnpm check` 能发现这份说明缺了规定的标题或关键事实。
- 保持源码不打开、不解析这份文件。

**Non-Goals:**

- 不新增安装包、发布地址或 Git 远程。
- 不把说明写进界面，也不恢复习惯合同。
- 不改分拣规则、数据库表或 `D:\workplace\FileManager`。

## Decisions

### 文件放在仓库根，文件名就是 user.md

读者要的就是这个文件名。放在 `docs/` 或改叫 `README.md` 都会让根目录仍然没有他们点名的文件。

备选是只写 `README.md`。当前根目录两份都没有，但本次要求的文件名是 `user.md`，所以根上的说明用这个名字。不另写一份重复的 README。

### 说明是静态 Markdown，程序不读取

习惯合同和给人读的说明同名。源码与测试继续禁止出现 `user.md` 字符串，这样实现阶段不能顺手加一个读取函数。说明正文自己写一句：本文件不被程序读取，也不是习惯或预设。

备选是改边界脚本，允许测试文件写这个字符串再去读文件。没必要。校验可以放在已经被排除在该扫描之外的 `.mjs` 里。

### 用现有边界脚本核对说明，不新开测试文件

`check-boundaries.mjs` 在 `pnpm check` 里运行，且自身是 `.mjs`，不受「源码不得出现 user.md」的约束。实现时在这个脚本里读取仓库根的 `user.md`，确认五个标题都在，并确认正文能看到这些事实：分拣匣、没有预设、`pnpm install`、`pnpm dev`、监视目录、归档根目录、Electron 的 SQLite 原生模块、Node 自带 SQLite、`pnpm test`、`pnpm check`、`filing.db`、`sortbox-fork`、不使用 `Sortbox\sortbox`、移动记录含来源与命中或新建、留下的文件有原因、本文件不被程序读取。

正文不得含 `http://` 或 `https://`。这样不会编造下载地址。

备选是人工对照规格。规格要求可检查，所以放进已有的 `pnpm check`。

### 下载一节写现状，不写发布步骤

现状是把 `D:\workplace\SortboxFork` 当作项目目录，执行 `pnpm install`。文档用这个说法，并明确没有安装包。不写 Node 的具体版本号，因为 `package.json` 没有 `engines`。

备选是写一套 GitHub Release 步骤。仓库没有远程，也没有安装包配置，写出来就是编造。

### 项目介绍只写已经实现的归宿

介绍列出内置类别：安装包、压缩包、图片、音频、视频、表格、文档。并写明已有文件夹会先被考虑，证据不足则留在原地。不写预设编辑，不写未分类自动搬家。

## Risks / Trade-offs

- [说明和以后的行为分开演变] → 边界脚本锁定规格里的关键事实；行为变了就要同时改说明和检查。
- [「下载」被理解成安装包] → 该节第一句写明当前没有安装包，取得的是项目目录。
- [原生模块在不同机器上的安装方式不同] → 只写「Electron 需要适用于该运行时的 SQLite 原生模块」，不写某一次手工放置的文件路径。
- [同名文件被误当成习惯合同] → 源码禁令保留，正文声明不被读取。

## Migration Plan

新增 `user.md`，并让边界脚本开始检查它。没有数据要迁移。撤回时删掉该文件和对应检查即可，数据库与已整理的文件不受影响。
