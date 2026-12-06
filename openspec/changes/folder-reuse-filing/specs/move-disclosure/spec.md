# Spec Delta

## Purpose

本能力把内部的证据读取和用户必须能查看的移动说明分开。文件被移动时，用户要能看清来源、实际落点和为什么选了这个文件夹；只是读取标题或名单时，不必出现在主界面的实时动态里。

## ADDED Requirements

### Requirement: Tool reads are not a live feed
系统 SHALL 把证据读取记在内部记录中。系统 MUST NOT 在主界面为每一次读取标题、读取压缩包名单或比对已有文件夹追加一条实时动态。

#### Scenario: Evidence is read during filing
- **WHEN** 系统在分拣时读取了标题或压缩包名单
- **THEN** 主界面不新增这条读取的实时动态

### Requirement: Each move has a user-visible account
文件被移动时，系统 SHALL 保存一条用户可打开的移动说明。说明 MUST 包含来源路径、实际落到的路径、文件夹的归宿名称，以及命中已有文件夹还是新建文件夹。实际路径若因重名而改变，说明 MUST 使用改变后的路径。

#### Scenario: File enters an existing folder
- **WHEN** 文件被移入一个已有文件夹
- **THEN** 移动说明中能看到来源、实际落点、该文件夹名称，以及这次是命中已有文件夹

#### Scenario: File enters a new folder
- **WHEN** 文件被移入一个新建文件夹
- **THEN** 移动说明中写明这次新建了文件夹，并给出实际落点

### Requirement: Staying is not shown as a move
文件留在原地时，系统 MUST NOT 写入移动说明。未移动的原因 SHALL 在用户打开该文件时可以查看，并且 MUST NOT 作为实时动态推到主界面。

#### Scenario: File stays in place
- **WHEN** 分拣没有把握，文件留在原地
- **THEN** 处理记录中不出现这次移动

#### Scenario: User opens a file that stayed
- **WHEN** 用户打开一个留在原地的文件
- **THEN** 用户能看到它未被移动的原因
