# Spec Delta

## Purpose

让第一次接触分拣匣的人从仓库根的说明里知道项目是什么、怎样取得、怎样第一次打开、怎样测试，以及数据放在哪里。

## ADDED Requirements

### Requirement: Guide file
仓库根 SHALL 提供一份中文 `user.md`，只供人阅读。

#### Scenario: Reader opens the repository root
- **WHEN** 读者打开仓库根目录
- **THEN** 存在 `user.md`，正文为中文

### Requirement: Required sections
`user.md` SHALL 包含标题「项目介绍」「下载」「初次启动」「测试」「数据」。

#### Scenario: Required headings are present
- **WHEN** 对照本要求检查 `user.md`
- **THEN** 上述五个标题都在

### Requirement: Product introduction
项目介绍 SHALL 说明这是本机桌面程序「分拣匣」：它按本机证据整理监视目录中的文件，复用已经生成的文件夹，并且没有预设。

#### Scenario: Reader sees what the product does
- **WHEN** 读者阅读项目介绍
- **THEN** 能看到程序称为「分拣匣」、整理发生在本机、会复用已生成的文件夹，以及没有预设

#### Scenario: Built-in destinations are named
- **WHEN** 读者查看项目介绍中的归宿
- **THEN** 能看到安装包、压缩包、图片、音频、视频、表格、文档，以及证据不足时文件留在原地

### Requirement: Download matches the repository
下载一节 SHALL 说明当前从本机项目目录取得代码，并用 pnpm 安装依赖。该节 MUST NOT 写出仓库里不存在的发布地址或安装包文件名。

#### Scenario: No invented installer
- **WHEN** 读者查看如何取得程序
- **THEN** 说明指向项目目录和 `pnpm install`，且没有编造的下载链接或安装包

### Requirement: First launch
初次启动一节 SHALL 说明安装依赖后执行 `pnpm dev`，窗口标题为「分拣匣」，并且第一次要填写监视目录和归档根目录后才能整理。

#### Scenario: Reader opens the first window
- **WHEN** 读者按初次启动一节操作
- **THEN** 先安装依赖，再执行 `pnpm dev`，在标题为「分拣匣」的窗口里填写监视目录和归档根目录

### Requirement: Native database module
初次启动一节 SHALL 说明 Electron 窗口需要适用于该运行时的 SQLite 原生模块，并说明测试进程在该模块对 Node 不可用时可以使用 Node 自带的 SQLite。

#### Scenario: Reader sees the database module constraint
- **WHEN** 读者准备第一次打开窗口
- **THEN** 能看到 Electron 需要 SQLite 原生模块，而测试可以在 Node 侧使用自带 SQLite

### Requirement: Test commands
测试一节 SHALL 写出 `pnpm test` 和 `pnpm check`，并说明 `pnpm check` 依次包含类型检查、lint、测试和边界扫描。

#### Scenario: Reader runs the full check
- **WHEN** 读者按测试一节做完整检查
- **THEN** 使用的命令是 `pnpm check`

### Requirement: Data location
数据一节 SHALL 写明数据库位于应用用户数据目录下的 `filing/filing.db`，该用户数据目录对应应用名 `sortbox-fork`，并且不使用 `%APPDATA%\Sortbox\sortbox`。

#### Scenario: Reader locates the database
- **WHEN** 读者查找数据文件
- **THEN** 说明指向 `sortbox-fork` 下的 `filing\filing.db`，并写明不使用参考实现的 `Sortbox\sortbox` 目录

### Requirement: Stored records
数据一节 SHALL 说明库中保存初始化偏好、生成的文件夹、文件记录和每一轮计数。实际移动记录 SHALL 包含来源、实际落点、文件夹名称，以及这次是命中还是新建。留在原地的文件 SHALL 被说明为带有原因，且没有移动记录。

#### Scenario: Reader sees what a move record contains
- **WHEN** 读者查看数据一节中的移动记录
- **THEN** 能看到来源、实际落点、文件夹名称，以及命中或新建

#### Scenario: A stayed file has no move record
- **WHEN** 读者查看留在原地的文件如何被记录
- **THEN** 说明中有留下的原因，并且没有对应的移动记录

### Requirement: Guide is not configuration
运行中的程序 SHALL NOT 读取仓库根的 `user.md`，也 SHALL NOT 把它当作习惯、预设或配置。`user.md` 自身 SHALL 写明这一点。

#### Scenario: Filing ignores the guide
- **WHEN** 程序启动或整理一份文件
- **THEN** 它不打开 `user.md`

#### Scenario: The guide states it is not read
- **WHEN** 读者阅读 `user.md`
- **THEN** 能看到该文件不被程序读取，也不是习惯或预设
