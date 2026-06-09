# Verify Skill

事实核查验证工具 — 多轮搜索交叉比对，基于信源质量打分，生成结构化可信度审查报告。

## 工作流程

1. 从对话上下文中提取事实性声明
2. 多轮搜索收集信源，每条声明最多 8 个来源
3. 与本地知识库做域名匹配，标注信源权威性
4. LLM 对 4 个维度（信源权威性、多源一致性、信息时效性、引用深度）逐一评分
5. 输出 A-F 等级的可信度报告

## 快速开始

```bash
npm install
npm run build-kb    # 初始化知识库
```

## 使用

在 Claude Code 对话中输入：

```
/verify [可选：重点声明]
```

## 命令

| 命令 | 说明 |
|------|------|
| `npm run build-kb` | 将 `knowledge/sources.md` 编译为 JSON 知识库 |
| `npm run verify` | 运行 verify.ts（通常由子代理自动调用） |

## 知识库

`knowledge/sources.md` 维护可信/不可信来源列表，支持精确域名和通配符模式（如 `*.gov.cn`）。编辑后运行 `npm run build-kb` 生效。

## 配置

`config.json`：

| 字段 | 说明 | 默认值 |
|------|------|--------|
| `verification.searchRounds` | 搜索轮数 | 2 |
| `verification.maxSourcesPerClaim` | 每条声明最大来源数 | 8 |
| `verification.contextWindowTurns` | 上下文回溯轮数 | 20 |

## 环境变量

| 变量 | 说明 |
|------|------|
| `ANTHROPIC_API_KEY` | Anthropic API 密钥（评分必需） |
| `ANTHROPIC_BASE_URL` | API 地址（可选，用于代理） |
| `ANTHROPIC_MODEL` | 模型名称（默认 `claude-sonnet-4-6`） |
