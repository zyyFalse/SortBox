# Proposal

## Why

`D:\workplace\SortboxFork` 里没有给人读的说明。参考实现中的 `user.md` 是给程序读的习惯合同，本 fork 已经去掉该机制，所以第一次接触项目的人仍然看不到它是什么、怎样取得、怎样第一次打开、怎样跑测试，以及数据放在哪里。

## What Changes

- 在仓库根新增一份中文 `user.md`，只给人读。它必须说明项目整体、取得方式、初次启动、测试和数据。
- 取得方式按仓库现状书写：目录在本机，`package.json` 为私有，没有安装包，也没有已配置的 Git 远程。文档不得编造下载地址或安装包。
- 写明这份 `user.md` 不是习惯或预设，运行中的程序不读取它。这与已完成变更 `folder-reuse-filing` 一致，不恢复习惯合同。
- 不改变分拣、移动、数据库结构或界面行为。不修改 `D:\workplace\FileManager`。不实现 `agent-nature-presets`。

## Capabilities

### New Capabilities

- `user-guide`: 仓库根的人类说明必须覆盖项目介绍、取得方式、初次启动、测试和数据，并且运行时不把该文件当作配置。

### Modified Capabilities

- 无。主规格目录里还没有已发布的能力。`folder-reuse-filing` 仍是未归档变更，本变更不改它的分拣要求。

## Impact

- 新增仓库根 `user.md`。不新增依赖，不改 IPC、数据库和分拣函数。
- 读者会看到当前真实的启动命令、检查命令，以及 `%APPDATA%\sortbox-fork\filing\filing.db` 这一数据位置。
