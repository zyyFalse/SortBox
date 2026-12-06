# Spec Delta

## Purpose

本能力规定各列表和详情只显示已经保存、并且能由查询读出的字段。页面上的每一列都能对上一条记录，空列表要写明现在没有内容。

## ADDED Requirements

### Requirement: Pending files are a table
留在原地页 SHALL 用表格列出尚未移动的文件，列包括文件名、当前路径、大小和留下的原因。没有这样的文件时，页面 SHALL 写明没有留在原地的文件。页面 MUST NOT 提供把文件改派到预设的操作。

#### Scenario: A stayed file is listed
- **WHEN** 用户打开留在原地，且有一个未移动的文件
- **THEN** 表格中能看到它的文件名、当前路径、大小和原因

#### Scenario: Nothing stayed
- **WHEN** 用户打开留在原地，且没有未移动的文件
- **THEN** 页面写明没有留在原地的文件

### Requirement: Move records show the completed move
处理记录 SHALL 用表格列出来源、实际落点、文件夹名称、命中或新建，以及时间。文件留在原地时，处理记录 MUST NOT 出现这一次。没有移动时，页面 SHALL 写明暂无处理记录。

#### Scenario: A completed move is listed
- **WHEN** 用户打开处理记录，且有一次已经完成的移动
- **THEN** 该行能看到来源、实际落点、文件夹名称、命中或新建，以及时间

#### Scenario: No moves yet
- **WHEN** 用户打开处理记录，且还没有移动
- **THEN** 页面写明暂无处理记录

### Requirement: Library search uses the keyword
资料库 SHALL 提供关键字搜索。结果 SHALL 显示文件名、当前路径、状态、大小，以及已归入的文件夹名称；未归入时文件夹为空。没有匹配时，结果页 SHALL 写明没有匹配的文件。

#### Scenario: Keyword matches a file
- **WHEN** 用户按文件名中的词搜索
- **THEN** 结果中出现该文件的文件名、路径、状态、大小和文件夹名称

#### Scenario: Keyword matches nothing
- **WHEN** 用户搜索一个没有任何文件名包含的词
- **THEN** 结果页写明没有匹配的文件

### Requirement: Generated folders are listed without editing
文件夹页 SHALL 列出已生成文件夹的名称、路径、文件数和生成时间。用户 MUST NOT 在此新建、改名、删除或启用停用这些文件夹。还没有生成文件夹时，页面 SHALL 写明还没有文件夹。

#### Scenario: A generated folder is listed
- **WHEN** 用户打开文件夹页，且已有一个生成的文件夹
- **THEN** 该行能看到名称、路径、文件数和生成时间

#### Scenario: No folder yet
- **WHEN** 用户打开文件夹页，且还没有生成文件夹
- **THEN** 页面写明还没有文件夹，且没有新建入口

### Requirement: File detail shows the stored file
打开一个文件时，系统 SHALL 显示文件名、状态、大小、当前路径、原始路径，以及留下的原因或已归入的文件夹名称。

#### Scenario: User opens a stayed file
- **WHEN** 用户从留在原地打开一个文件
- **THEN** 详情中能看到它的大小、当前路径和未被移动的原因

#### Scenario: User opens a filed file
- **WHEN** 用户打开一个已经移动的文件
- **THEN** 详情中能看到它的当前路径和文件夹名称

### Requirement: Round detail lists that round's moves
用户从控制台打开一轮时，系统 SHALL 显示该轮的扫描数、归档数、留下数和失败数，以及这一轮里每次实际移动的文件名、结果、来源和落点。这一轮没有移动时，详情 SHALL 写明这一轮没有移动。

#### Scenario: Round has a move
- **WHEN** 用户打开一轮，且该轮有一次实际移动
- **THEN** 详情中能看到这次移动的文件名、结果、来源和落点

#### Scenario: Round has no move
- **WHEN** 用户打开一轮，且该轮没有实际移动
- **THEN** 详情写明这一轮没有移动
