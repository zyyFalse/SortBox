# Spec Delta

## Purpose

本能力规定文件没有命中任何已启用预设时，系统是否向用户提出预设建议。建议由独立开关控制，提出或处理建议都不会移动当前文件。

## ADDED Requirements

### Requirement: Advice switch is persisted
系统 SHALL 提供一个预设建议开关，并记住用户的选择。开关关闭时，系统 MUST NOT 新建或展示预设建议。开关状态 MUST NOT 阻止系统继续尝试命中已有预设。

#### Scenario: Switch is off
- **WHEN** 一个文件没有命中预设，且建议开关是关闭的
- **THEN** 系统不为该文件创建建议

#### Scenario: Switch does not block matching
- **WHEN** 建议开关是关闭的，且文件证据能命中一条已启用预设
- **THEN** 系统仍按命中结果处理该文件

### Requirement: A miss can create one suggestion
建议开关打开且文件未命中任何预设时，系统 SHALL 基于本机性质证据创建一条预设建议。建议 MUST 说明它依据的性质证据，以及建议用户新增或修改的预设内容。同一文件已有未处理建议时，系统 MUST NOT 再创建第二条。

#### Scenario: Switch is on and nothing hits
- **WHEN** 建议开关打开，且判断没有选出预设
- **THEN** 系统创建一条带证据说明的预设建议，文件仍留在原地

#### Scenario: Pending suggestion already exists
- **WHEN** 该文件已经有一条尚未处理的建议
- **THEN** 系统不另建一条建议

### Requirement: Handling a suggestion does not move the file
系统 MUST NOT 因为建议被创建、展示、接受或忽略而移动文件。接受建议 SHALL 只在用户确认后保存预设。忽略建议时，已有预设 MUST 保持不变。

#### Scenario: User accepts the suggestion
- **WHEN** 用户确认接受一条建议
- **THEN** 对应预设被保存，当前文件的路径不变

#### Scenario: User ignores the suggestion
- **WHEN** 用户忽略一条建议
- **THEN** 已启用的预设保持接受前的内容，文件路径不变
