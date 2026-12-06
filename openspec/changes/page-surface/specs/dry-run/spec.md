# Spec Delta

## Purpose

本能力让用户在控制台打开试运行。打开期间的一轮整理仍会判断并留下可查看的结果，但文件留在原处，也不写入正式的移动说明。

## ADDED Requirements

### Requirement: Dry run can be switched on the console
控制台 SHALL 提供试运行开关，并在页面上标明当前是开还是关。关闭是默认状态。系统 MUST NOT 因为一次整理结束而自行改变这个开关。

#### Scenario: Default is off
- **WHEN** 用户第一次打开控制台
- **THEN** 试运行是关

#### Scenario: Switch stays as the user set it
- **WHEN** 用户把试运行打开，并完成一轮整理
- **THEN** 试运行仍然是开

### Requirement: Dry run does not move files
试运行打开时，系统 SHALL 仍对要整理的目录做一轮判断，并记下每个文件打算进入的文件夹。系统 MUST NOT 移动这些文件，也 MUST NOT 把这次打算写成处理记录里的命中或新建。

#### Scenario: Intended folder is recorded without a move
- **WHEN** 试运行开着，一轮判断为一个文件选定了文件夹
- **THEN** 该文件仍在原来的路径，处理记录中没有这次命中或新建

#### Scenario: Round detail shows the intention
- **WHEN** 用户打开这一轮的详情
- **THEN** 能看到每个被判断的文件、打算进入的文件夹，以及文件没有被移动

### Requirement: A dry-run round is marked
试运行产生的轮次 SHALL 在控制台和该轮详情中标明这是试运行、文件未移动。正式移动产生的轮次 MUST NOT 被标成试运行。

#### Scenario: Console marks the round
- **WHEN** 用户在试运行打开时完成一轮
- **THEN** 控制台的这一轮写明试运行、文件未移动

#### Scenario: A real round stays unmarked
- **WHEN** 试运行关着，且一轮里发生了实际移动
- **THEN** 这一轮不标成试运行
