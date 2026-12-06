# Spec Delta

## Purpose

本能力规定分拣指示如何要求新建类型文件夹，以及用户补充何时进入模型。文件正文仍然留在本机。

## ADDED Requirements

### Requirement: A miss creates a type folder
没有可复用的文件夹时，系统 SHALL 要求模型按扩展名新建一个类型文件夹。`exe` 与 `msi` MUST 对应安装包，`zip`、`7z` 与 `rar` MUST 对应压缩包，`png`、`jpg`、`jpeg`、`gif` 与 `webp` MUST 对应图片，`mp3`、`wav` 与 `flac` MUST 对应音频，`mp4`、`mkv` 与 `avi` MUST 对应视频，`xls`、`xlsx` 与 `csv` MUST 对应表格，`pdf`、`doc`、`docx`、`ppt`、`pptx` 与 `txt` MUST 对应文档。标题为空 MUST NOT 成为留下的理由。

#### Scenario: A pdf has no existing folder
- **WHEN** 已有文件夹都不能复用，且文件扩展名是 pdf
- **THEN** 指示要求新建名为文档的类型文件夹

#### Scenario: An empty title still uses the type
- **WHEN** 文件属于已知类型，且标题属性为空
- **THEN** 指示仍然要求按该类型新建，而不是留下

### Requirement: A written hint is considered
用户补充为空时，系统 MUST NOT 把补充段交给模型。用户补充不为空时，系统 SHALL 把它附在固定契约和类型尺度之后，并要求模型考虑其中的称呼和粗细。补充 MUST NOT 使模型可以要求读取正文、提交磁盘路径或使用已有文件夹列表以外的编号。

#### Scenario: Empty hint stays out of the instruction
- **WHEN** 用户没有写补充提示
- **THEN** 交给模型的指示不包含用户补充段

#### Scenario: A written hint is appended
- **WHEN** 用户写了补充提示并保存
- **THEN** 下一次判断的指示在类型尺度之后包含这段文字

### Requirement: Body text stays on this machine
系统 MUST NOT 为判断读取或发送文件正文。交给模型的证据 SHALL 仍限于文件名、扩展名、大小、标题属性和压缩包内文件名。

#### Scenario: A document is judged without its body
- **WHEN** 系统整理一份文档
- **THEN** 证据摘要不包含正文，指示也说明正文不会提供
