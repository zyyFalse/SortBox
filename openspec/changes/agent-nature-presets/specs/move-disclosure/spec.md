# Spec Delta

## Purpose

本能力把内部分析记录和用户必须能查看的移动说明分开。工具怎么被调用不必实时出现在主界面；文件一旦被移动，用户必须能看清这一次的来源、落点和依据。

## ADDED Requirements

### Requirement: Tool use is not a live feed
系统 SHALL 把工具调用记在内部记录中。系统 MUST NOT 在主界面上为每一次读取标题、读取压缩包名单或查询历史追加一条实时动态。

#### Scenario: Nature evidence is read
- **WHEN** 系统在判断过程中读取了文档标题或压缩包名单
- **THEN** 主界面不新增这条读取的实时动态，该次读取可以留在内部记录里

### Requirement: Each move has a user-visible account
文件被移动时，系统 SHALL 保存一条用户可打开的移动说明。说明 MUST 包含来源路径、实际落到的路径、预设名称，以及这次命中所依据的证据摘要。实际路径若因重名而改变，说明 MUST 使用改变后的路径。

#### Scenario: File is archived
- **WHEN** 一个文件被移入某条预设
- **THEN** 处理记录中能看到来源、实际落点、预设名称和证据摘要

#### Scenario: Destination was renamed
- **WHEN** 目标文件名因重名被改成带后缀的新名字
- **THEN** 移动说明中的落点是这个新路径

### Requirement: A miss is not shown as a move
文件留在原地时，系统 MUST NOT 写入移动说明。未移动的原因 SHALL 在用户打开该文件或未处理列表时可以查看，并且 MUST NOT 作为实时动态推到主界面。

#### Scenario: File stays
- **WHEN** 判断没有命中预设，文件留在原地
- **THEN** 处理记录中不出现这次移动

#### Scenario: User inspects a pending file
- **WHEN** 用户打开一个留在原地的文件
- **THEN** 用户能看到它未被移动的原因
