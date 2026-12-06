# Spec Delta

## Purpose

本能力让用户在控制台填写要整理的目录和整理后的目录，并看到待处理数、文件夹数和每一轮合计。启动时不再被单独的初始化页拦住。

## ADDED Requirements

### Requirement: Startup opens the main window
系统 SHALL 在启动后直接进入带侧栏的主界面，并把控制台作为当前页。系统 MUST NOT 先显示整屏初始化页才允许进入主界面。

#### Scenario: First launch shows the console
- **WHEN** 用户启动程序，且还没有保存过两个目录
- **THEN** 窗口直接是主界面，当前页是控制台

#### Scenario: Later launch still opens the console
- **WHEN** 用户再次启动，且两个目录已经保存
- **THEN** 窗口直接是主界面，不经过初始化页

### Requirement: Console saves both directories
控制台 SHALL 让用户从系统文件夹窗口选择要整理的目录和整理后的目录，并把选中的路径用于之后的整理。用户取消选择时，系统 MUST NOT 改掉已经保存的路径。两个目录都还没有选择时，系统 MUST NOT 开始整理。

#### Scenario: Both directories are saved
- **WHEN** 用户在控制台为两个目录都选好文件夹
- **THEN** 之后的立即整理使用这两个目录

#### Scenario: One directory is missing
- **WHEN** 用户只保存了其中一个目录并要求立即整理
- **THEN** 系统不开始整理，并在控制台说明还缺目录

### Requirement: Console shows the current tally
控制台 SHALL 显示待处理文件数、已生成文件夹数，以及最近每一轮的开始时间、扫描数、归档数、留下数和失败数。还没有任何一轮时，系统 SHALL 显示还没有整理过。

#### Scenario: Counts follow stored records
- **WHEN** 用户打开控制台，且已有待处理文件和已生成文件夹
- **THEN** 页面上的两个数字与这些记录的数量一致

#### Scenario: No round yet
- **WHEN** 用户打开控制台，且还没有整理轮次
- **THEN** 页面写明还没有整理过

### Requirement: Immediate run uses the saved directories
两个目录都已保存时，控制台 SHALL 提供立即整理。用户触发后，系统 SHALL 对要整理的目录执行一轮，并把这一轮的扫描数、归档数、留下数和失败数显示出来。

#### Scenario: User runs a round
- **WHEN** 两个目录都已保存，用户在控制台触发立即整理
- **THEN** 系统完成一轮，控制台能看到这一轮的四项计数
