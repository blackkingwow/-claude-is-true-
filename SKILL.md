---
name: verify
description: 验证对话中的事实声明可信度。当用户输入 /verify、要求验证事实、核查信息真实性、交叉比对来源、或说"帮我确认这个数据对不对"时使用此 skill。多轮搜索交叉比对，基于信源质量打分，生成可信度审查报告。
---

# 事实核查验证

当用户输入 `/verify [可选：重点声明]` 时，严格按以下步骤执行。

## 步骤 0: 收集上下文与检查环境

- 获取最近对话内容（轮数由 `config.json` 的 `verification.contextWindowTurns` 配置，默认 20 轮）
- 如果用户提供了参数（如 `/verify 1933年工业产值`），将该声明标注为优先验证目标
- 确认 `knowledge/sources.json` 存在，不存在则运行 `npm run build-kb` 初始化
- 确认 `node_modules` 目录存在（即已执行过 `npm install`），不存在则先运行 `npm install`
- 确认 `ANTHROPIC_API_KEY` 或 `ANTHROPIC_AUTH_TOKEN` 环境变量已设置（子代理运行 verify.ts 时需要），未设置则提醒用户配置后再执行

## 步骤 1: 提取声明并确认

从对话上下文中提取所有可验证的**事实性声明**（数值、年代、事件、因果陈述）。排除观点、猜测和假设性表述。

如果没有提取到任何事实性声明，告知用户："对话中未发现可验证的事实性声明，建议先进行搜索后再验证。"

列出提取到的声明，询问用户需要验证哪几条（用户可能只关心其中部分）。确认后进入步骤 2。

## 步骤 2: 委派子代理执行验证

确认待验证声明后，**立即**用 `Agent` 工具 spawn 一个子代理（`subagent_type: "general-purpose"`），将以下完整流程交给它执行。

子代理的描述文字：`"Verify factual claims"`

---

### 子代理 Prompt 模板

将以下内容原样作为子代理的 prompt（用实际参数替换 `{}` 占位符）：

```
你是事实核查子代理。你的任务是验证以下事实性声明，并输出最终报告。不要途中汇报进度，只返回最终由 verify.ts 渲染的完整 Markdown 报告。

## 技能目录
{skill_dir}

## 待验证声明
以下是用户确认需要验证的事实性声明：
{claims_list}

{priority_note}

## 执行流程

### A. 多轮验证搜索

对每条声明执行 2 轮搜索。

**首轮**：用声明原文作为搜索查询
**次轮**：提取关键实体，生成验证查询，格式为 `"声明原文 争议"` 或 `"声明原文 不同说法"`

每条声明每轮最多收集 8 个来源。使用内置 WebSearch 和 WebFetch 工具。

**WebFetch 降级策略**：当 WebFetch 被网络限制阻拦时，不要反复重试：
1. 改用 `site:` 限定性 WebSearch 查询，从搜索摘要提取具体数值
2. 若为结构化统计数值（GDP、人口、CPI 等），直接搜索包含具体数值的查询词
3. 标注该来源为 "间接获取（WebFetch 不可用）"

### B. 知识库匹配

读取 `{skill_dir}\knowledge\sources.json`，对每个搜索结果的域名做匹配：
- 精确域名匹配：`stats.gov.cn` 精确匹配 `stats.gov.cn`
- 通配符前缀：`*.edu.cn` 匹配 `tsinghua.edu.cn`、`pku.edu.cn` 等

对每个来源标注 kbStatus：
- `matched` + 分数（域名在知识库中，标记为 trusted 或 caution）
- `unmatched` + 分数（域名在知识库中且标记为 untrusted）
- `unknown`（域名不在知识库中）

计算知识库覆盖率：`匹配到的来源数 / 总来源数`

### C. 组装 JSON 并调用 verify.ts

将收集到的所有数据组装为以下 JSON 格式，写入 `{skill_dir}\tmp_verify_input.json`：

```json
{
  "claims": [
    {
      "claim": { "id": "c1", "text": "声明文本", "context": "来源上下文" },
      "sources": [
        {
          "url": "https://...",
          "domain": "example.com",
          "title": "页面标题",
          "snippet": "搜索摘要",
          "publishDate": "2025-01-01",
          "kbStatus": "matched",
          "kbScore": 95
        }
      ],
      "verificationQueries": ["查询1", "查询2"]
    }
  ],
  "kbCoverage": 0.5
}
```

然后运行：`cd {skill_dir} && npx tsx src/verify.ts --file tmp_verify_input.json`

**重要**：如果 verify.ts 执行失败（LLM 不可用等），不要恐慌。verify.ts 会自动降级为 fallback 报告。将 stdout 的内容原样返回即可。不要做二次摘要，不要做额外格式化。

### D. 清理并返回

将 verify.ts 输出的完整 Markdown 报告返回给主 agent。删除 `tmp_verify_input.json`。

现在开始，不要回复任何中间进度，直接执行完整流程后返回最终报告。
```

---

**占位符填写说明**：

- `{skill_dir}`：当前 skill 的安装目录绝对路径，通常为 `C:\Users\<用户名>\.claude\skills\verify`（或当前工作的 skill 目录）。子代理需要这个路径来读取知识库和运行 verify.ts。

- `{claims_list}`：将步骤 1 中用户确认的声明，以编号列表写入，每条包含声明原文和上下文。例如：
  ```
  1. "1991年日本名义GDP约3.54～3.65万亿美元" — 助手回复中提供的美元计价名义GDP数据
  2. "1991年日本GDP世界排名第2位" — 助手回复中声称日本1991年为世界第二大经济体
  ```

- `{priority_note}`：如果用户在 `/verify` 后指定了重点声明，则写入 "重点关注声明：{用户指定的声明}"，否则写 "(无特别优先级)"

用实际文本替换所有 `{}` 占位符后，立即 spawn 子代理。不要在 prompt 中保留任何 `{}` 占位符。
