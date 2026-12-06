# Spec Delta

## Purpose

本能力规定分拣助手如何处理一个下载文件。助手收到本机证据摘要后，优先考虑已经生成的文件夹，也可以新建，证据不足时把文件留在原地。系统强制执行的是：不上传文件字节、不接受自由路径、不合法就留下。

## ADDED Requirements

### Requirement: Decision uses local evidence only
系统 SHALL 只把本机证据摘要交给分拣助手。证据包括文件名、扩展名、大小、修复后的文件名、文档标题属性和压缩包内的文件名列表，并且每种读取 MUST 有上限。系统 MUST NOT 把文件字节发给模型。归宿由 Vercel AI SDK 的工具循环向 OpenAI 提交。助手只能选择已有文件夹编号或一个新建文件夹名。

#### Scenario: Title is available locally
- **WHEN** 系统需要文档标题来判断一个文件
- **THEN** 标题只从本机文件中读取，且不上传文件字节

#### Scenario: File bytes stay on this machine
- **WHEN** 系统对一个文件做分拣
- **THEN** 发往模型的内容不包含文件字节

#### Scenario: Missing model leaves the file
- **WHEN** 没有可用的模型调用
- **THEN** 文件留在原地

### Requirement: First filing creates a folder only when confident
归档根下还没有本程序生成的文件夹时，系统 SHALL 在证据足以确定一个归宿时新建一个文件夹并移入文件。证据不足时，系统 MUST 把文件留在原地，且 MUST NOT 新建文件夹。

#### Scenario: First confident file creates a folder
- **WHEN** 归档根下还没有任何本程序生成的文件夹，且文件证据足以确定一个归宿
- **THEN** 系统新建一个文件夹并把文件移入其中

#### Scenario: First uncertain file stays
- **WHEN** 归档根下还没有任何本程序生成的文件夹，且证据不足以确定归宿
- **THEN** 文件仍在原路径，归档根下不出现新文件夹

### Requirement: Later filings consider existing folders first
归档根下已经有本程序生成的文件夹时，系统 MUST 先判断这些文件夹里有没有命中，然后才考虑新建。证据支持其中某个文件夹时，系统 SHALL 选中它。

#### Scenario: Existing folder matches the new file
- **WHEN** 归档根下已有文件夹，且新文件的证据支持其中某一个
- **THEN** 系统选中该文件夹，而不是先新建另一个

#### Scenario: Specific folder outranks a coarse one
- **WHEN** 一个已有文件夹的名称出现在标题或文件名中，同时另一个已有文件夹只表示更宽的文件类型
- **THEN** 系统选中名称被证据支持的那个文件夹

### Requirement: A hit reuses the folder
命中已有文件夹时，系统 SHALL 把文件移入该文件夹。系统 MUST NOT 为同一归宿再生成一个新文件夹。

#### Scenario: Same kind of file arrives again
- **WHEN** 新文件命中一个已经存在的生成文件夹
- **THEN** 文件进入该文件夹，归档根下不因此增加同名或同归宿的新文件夹

### Requirement: A new folder requires a miss and confidence
没有任何已有文件夹被命中时，系统 SHALL 仅在证据足以确定一个新归宿时新建一个文件夹并移入文件。证据不足时，系统 MUST 把文件留在原地，且 MUST NOT 新建文件夹。已知扩展名对应的内置类别视为有把握；没有已知类别、标题和文件名也提不出稳定名称时视为没有把握。

#### Scenario: Confident miss creates one folder
- **WHEN** 已有文件夹都不适合，且文件属于一个尚未生成文件夹的内置类别
- **THEN** 系统只新建该类别的一个文件夹并把文件移入其中

#### Scenario: Uncertain miss stays
- **WHEN** 已有文件夹都不适合，且文件没有已知类别，标题和文件名也提不出稳定名称
- **THEN** 文件仍在原路径，归档根下不出现新文件夹

### Requirement: A repeated label opens a more specific folder
同一个具体名称已经在更早的文件上出现过至少两次，且还没有文件夹使用该名称时，系统 SHALL 为当前文件新建这个文件夹并移入，即使更宽的类别文件夹已经存在。更早的文件 MUST NOT 因为这次新建而被再次移动。该名称之后再次出现时，系统 MUST 命中这个文件夹，而不是更宽的类别文件夹。

#### Scenario: Third occurrence opens the folder
- **WHEN** 同一名称已经在两份更早的文件上出现过，当前文件再次出现该名称，且没有同名文件夹
- **THEN** 系统新建该名称的文件夹并把当前文件移入，更早的两份文件留在它们现在的位置

#### Scenario: Later occurrence hits the specific folder
- **WHEN** 该名称的文件夹已经生成，当前文件的标题或文件名再次包含该名称，同时更宽的类别文件夹也存在
- **THEN** 系统选中该名称的文件夹

### Requirement: The service executes one accepted decision
系统 SHALL 只执行助手给出的、且通过校验的一个归宿。命中时文件夹编号必须属于当前已有文件夹。新建时名称必须是单个路径片段。不合法的归宿 MUST 使文件留在原地。

#### Scenario: Hit uses the named folder
- **WHEN** 助手命中一个当前存在的文件夹
- **THEN** 文件进入该文件夹

#### Scenario: Invalid decision stays
- **WHEN** 助手没有给出合法归宿
- **THEN** 文件仍在原路径
