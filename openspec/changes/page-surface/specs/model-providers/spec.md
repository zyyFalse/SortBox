# Spec Delta

## Purpose

本能力让设置页在 OpenAI 和 DeepSeek 之间选择模型，并分别保存密钥。整理时只使用当前所选提供方的模型和密钥，文件字节仍然留在本机。

## ADDED Requirements

### Requirement: Settings offers two providers
设置页 SHALL 让用户选择 OpenAI 或 DeepSeek。选择 OpenAI 时，可选模型是 `gpt-5.4-mini`、`gpt-5.4`、`gpt-4.1-mini` 和 `gpt-4o-mini`，默认是 `gpt-5.4-mini`。选择 DeepSeek 时，可选模型是 `deepseek-chat` 和 `deepseek-reasoner`。页面 MUST NOT 把 DeepSeek 的模型写成通过 OpenAI 接口调用。

#### Scenario: OpenAI models stay available
- **WHEN** 用户在设置页选择 OpenAI
- **THEN** 模型列表包含 `gpt-5.4-mini`、`gpt-5.4`、`gpt-4.1-mini` 和 `gpt-4o-mini`

#### Scenario: DeepSeek has its own models
- **WHEN** 用户在设置页选择 DeepSeek
- **THEN** 模型列表是 `deepseek-chat` 和 `deepseek-reasoner`，并且说明不写这些模型走 OpenAI 接口

### Requirement: Each provider keeps its own secret
系统 SHALL 为 OpenAI 和 DeepSeek 分别保存密钥。保存时密钥留空，系统 MUST 保留该提供方已经保存的密钥，且 MUST NOT 改写另一个提供方的密钥。不在可选列表中的模型 MUST NOT 被保存。

#### Scenario: Blank secret keeps the previous one
- **WHEN** 用户更换该提供方的模型，密钥留空并保存
- **THEN** 模型改为新选择，该提供方原有密钥仍在

#### Scenario: Other provider secret is untouched
- **WHEN** 用户保存 DeepSeek 的模型和密钥
- **THEN** 已经保存的 OpenAI 密钥不变

#### Scenario: Unknown model is rejected
- **WHEN** 用户保存一个不在当前提供方列表中的模型
- **THEN** 保存失败，并说明不支持的模型

### Requirement: Filing uses the selected provider
整理时，系统 SHALL 使用当前保存的提供方、该提供方的模型和密钥。该提供方没有密钥时，文件 MUST 留在原地。无论选择哪一家，系统 MUST NOT 把文件字节发给模型。

#### Scenario: DeepSeek is selected
- **WHEN** 当前保存的提供方是 DeepSeek，且该密钥可用
- **THEN** 这一轮的判断使用 DeepSeek 的模型和密钥

#### Scenario: Selected provider has no secret
- **WHEN** 当前提供方没有密钥，用户进行整理
- **THEN** 文件留在原地

#### Scenario: File bytes stay local
- **WHEN** 系统使用 DeepSeek 或 OpenAI 判断一个文件
- **THEN** 发出的内容不包含文件字节
