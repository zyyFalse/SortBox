# Spec Delta

## Purpose

本能力规定助手如何用文件名和本机性质证据去命中已启用的预设。只有命中某一条预设之后才允许移动文件；一条都没命中时，文件留在原地。

## ADDED Requirements

### Requirement: Judgment uses local evidence
系统 SHALL 用文件名、扩展名、大小，以及本机性质证据判断预设。性质证据只包括修复后的文件名文本、文档标题属性和压缩包内的文件名列表，并且 MUST 有读取字节上限。系统 MUST NOT 为了这次判断把文件内容发到网络。

#### Scenario: Title supports an existing preset
- **WHEN** 文件名不含某条已启用预设的条件词，但文档标题里含有该条件词或该预设的名称，且扩展名和大小限制允许
- **THEN** 系统将该预设视为命中

#### Scenario: Evidence is read locally
- **WHEN** 系统读取标题属性或压缩包内文件名
- **THEN** 读取只发生在本机，且不上传文件字节

### Requirement: A hit selects one enabled preset
系统 SHALL 在所有命中的已启用预设中按固定顺序选出一条。文件名条件或预设名称被证据支持的命中，优先于只靠扩展名的命中。同级再按预设优先级和更小的预设编号决定。系统 MUST NOT 选中已停用的预设。

#### Scenario: Name evidence outranks extension
- **WHEN** 同一文件既满足一条只按扩展名接收的预设，又有另一条预设的名称或条件词出现在标题或文件名中
- **THEN** 系统选中后者

#### Scenario: Disabled preset is ignored
- **WHEN** 证据只支持一条已停用的预设
- **THEN** 系统不把该预设当作命中

### Requirement: Only a hit may move the file
系统 SHALL 仅在选出一条预设后移动文件。目标路径 MUST 由该预设自己的目录规则算出。判断步骤 MUST NOT 提交一个自由路径作为目标。

#### Scenario: Hit archives under the preset
- **WHEN** 判断选出一条已启用预设
- **THEN** 文件被移到该预设目标目录下，并留下移动说明

#### Scenario: Destination comes from the preset
- **WHEN** 判断已经选出预设
- **THEN** 实际落点位于该预设的目标目录之内

### Requirement: A miss does not move the file
没有任何已启用预设被命中时，系统 MUST 把文件留在当前路径。系统 MUST NOT 因为未命中而把文件移入未分类目录。

#### Scenario: No preset applies
- **WHEN** 判断结束时没有选出预设
- **THEN** 文件仍在原来的路径

#### Scenario: Extension preset can still hit
- **WHEN** 没有名称或条件词被证据支持，但有一条已启用预设只按该扩展名接收此文件
- **THEN** 系统选中这条扩展名预设并可以移动

### Requirement: Move stays inside the fence
系统 MUST NOT 为了归类删除文件内容，也 MUST NOT 覆盖已存在的文件。跨位置移动失败时，源文件 MUST 留在原处。

#### Scenario: Destination name already exists
- **WHEN** 预设算出的目标文件名已经存在
- **THEN** 系统改用一个不冲突的新文件名完成移动，原有文件保持不变

#### Scenario: Move fails
- **WHEN** 移动过程失败
- **THEN** 源文件仍留在移动开始前的路径
