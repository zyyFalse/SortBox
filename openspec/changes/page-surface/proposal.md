# Proposal

## Why

现在的窗口只有标题和短列表。监视目录和归档根被单独的初始化页挡住，其余页面看不出文件、轮次和模型各自对应哪条数据。下一步补界面时，必须沿用已经落地的分拣行为，而不是回到预设方案。

## What Changes

- 启动直接进入主界面。控制台填写要整理的目录和整理后的目录，调用已有的 `completeSetup`。不再用初始化整屏拦住。
- 控制台显示 `dashboard` 已有的待处理数、文件夹数和每一轮，并用 `runNow` 做立即整理。
- 新增试运行。打开时 `runNow` 只记这一轮的结果，不移动文件。
- 留在原地、处理记录、资料库、文件夹、文件详情按已有查询显示对应字段。文件大小和某一轮中的每个文件已经在库里，补上读取方法后再显示。
- 设置页在现有 OpenAI 模型之外增加 DeepSeek。两家各自保存密钥；DeepSeek 的模型是 `deepseek-chat` 和 `deepseek-reasoner`。
- 实现时阅读这些材料，并按这个顺序取舍：
  - `folder-reuse-filing`：分拣、文件夹复用、移动说明的实现依据。不恢复预设，不把看不准的文件搬进未分类目录。
  - `write-user-md`：给人读的说明。初次启动一节要改成在控制台填写两个目录。
  - `D:\workplace\FileManager`：只借鉴页面上的表格、空状态和侧栏，不复制它的代码，也不把它的预设、习惯、未分类目录和启动策略搬过来。
  - `agent-nature-presets`：不作为实现依据。

## Capabilities

### New Capabilities

- `console-directories`: 在控制台填写监视目录和归档根，并看到已有的计数、轮次和立即整理。
- `dry-run`: 试运行打开时只记录结果，不移动文件。
- `record-views`: 各列表和详情显示与查询接口对应的字段，包括文件大小和某一轮中的文件。
- `model-providers`: 设置页在 OpenAI 与 DeepSeek 之间选择模型和密钥。

### Modified Capabilities

- 无。`openspec/specs/` 里还没有已发布的能力。上述行为写在本变更的新增规格里，不改写其他变更目录中的规格。

## Impact

- `FilingApi` 增加试运行、文件大小、轮次内记录，以及带提供方的模型设置。已有的 `completeSetup`、`dashboard`、`runNow` 和各列表方法保持为页面对应的接口。
- 监视钩子 `DirectoryWatch` 的启动、停止不在本变更中实现，控制台也不放启动、停止、暂停或整理策略。
- 目录用系统文件夹窗口选择，选中后写入 `completeSetup`。取消选择不改已保存的路径。
- 参考仓库 `D:\workplace\FileManager` 不修改。
