# Spec Delta

## Purpose

本能力规定归档根下的文件夹只由本程序在分拣成功时生成，并在以后的分拣中被复用。产品不提供预设，用户也不能事先创建一套归宿规则。

## ADDED Requirements

### Requirement: Folders are created only by filing
系统 SHALL 只在一次有把握的分拣需要新归宿时，在归档根下生成文件夹。用户 MUST NOT 通过界面事先创建、改名或删除这些文件夹来充当分拣规则。系统 MUST NOT 提供预设的创建、编辑、启用或停用。

#### Scenario: User cannot create a preset
- **WHEN** 用户查看归宿管理
- **THEN** 界面不提供预设编辑，只显示本程序已经生成的文件夹

#### Scenario: Folder appears after a move
- **WHEN** 一次分拣新建了文件夹并完成移动
- **THEN** 该文件夹出现在已生成文件夹列表中，并带有它的归宿名称和生成时间

### Requirement: Generated folders are the only destinations
系统 SHALL 把已生成文件夹作为文件移动的唯一归宿集合。判断结果 MUST NOT 指向预设、习惯规则或一个任意路径。

#### Scenario: Decision names a generated folder
- **WHEN** 分拣决定移动一个文件
- **THEN** 目标是列表中的某个已生成文件夹，或是这次刚刚生成的那一个

#### Scenario: Habit file is not a rule source
- **WHEN** 系统启动并加载配置
- **THEN** 不读取习惯文件来决定文件归宿

### Requirement: Folder identity stays stable
已生成文件夹的归宿名称 SHALL 在后续命中中保持不变。系统 MUST NOT 因为后来的文件而把该文件夹改成另一个归宿。

#### Scenario: Later file reuses the name
- **WHEN** 一个新文件命中已有文件夹
- **THEN** 文件夹的归宿名称与生成时相同
