#!/usr/bin/env npx tsx
import { ChatAnthropic } from "@langchain/anthropic";
import { readFileSync } from "fs";
import {
  VerifyInputSchema,
  ScoringResultSchema,
  computeWeights,
  computeGrade,
  coverageLabel,
  type VerifyInput,
  type ScoredClaim,
  type DimensionScore,
  type ClaimWithSources,
} from "./types.js";

function resolveInputPath(): string | null {
  const idx = process.argv.indexOf("--file");
  if (idx !== -1 && process.argv[idx + 1]) return process.argv[idx + 1];
  return null;
}

async function main() {
  const filePath = resolveInputPath();
  let raw: string;
  if (filePath) {
    try {
      raw = readFileSync(filePath, "utf-8");
    } catch (e) {
      process.stderr.write("无法读取文件 " + filePath + ": " + String(e) + "\n");
      process.exit(1);
    }
  } else {
    raw = await readStdin();
  }
  let input: VerifyInput;
  try {
    input = VerifyInputSchema.parse(JSON.parse(raw));
  } catch (e) {
    process.stderr.write("输入 JSON 格式无效: " + String(e) + "\n");
    process.exit(1);
  }

  const apiKey =
    process.env["ANTHROPIC_API_KEY"] ?? process.env["ANTHROPIC_AUTH_TOKEN"];
  if (!apiKey) {
    process.stderr.write("未找到 ANTHROPIC_API_KEY 或 ANTHROPIC_AUTH_TOKEN 环境变量，降级为模板渲染\n");
    renderFallbackReport(input);
    return;
  }

  const baseURL = process.env["ANTHROPIC_BASE_URL"];
  const llm = new ChatAnthropic({
    model: process.env["ANTHROPIC_MODEL"] ?? "claude-sonnet-4-6",
    apiKey,
    temperature: 0,
    ...(baseURL ? { anthropicApiUrl: baseURL } : {}),
  });

  const structuredLlm = llm.withStructuredOutput(ScoringResultSchema, {
    name: "credibility_scorer",
  });

  const weights = computeWeights(input.kbCoverage);
  const scoredClaims: ScoredClaim[] = [];

  for (const cs of input.claims) {
    const prompt = buildScoringPrompt(cs, input.kbCoverage);

    let dimensions: DimensionScore[];
    try {
      const result = await structuredLlm.invoke(prompt);
      if (!result.claims[0]) throw new Error("LLM 未返回评分");
      const scored = result.claims[0];
      dimensions = scored.dimensions.map((d) => ({
        name: d.name,
        rawScore: d.rawScore,
        weight: 0,
        weightedScore: 0,
        reasoning: d.reasoning,
      }));
    } catch (e) {
      process.stderr.write(
        `声明 ${cs.claim.id} 打分失败: ${String(e)}，使用降级评分\n`
      );
      dimensions = fallbackDimensions(cs);
    }

    const scored: DimensionScore[] = dimensions.map((d) => {
      const w =
        d.name === "信源权威性"
          ? weights.authority
          : d.name === "多源一致性"
            ? weights.consistency
            : d.name === "信息时效性"
              ? weights.timeliness
              : weights.citationDepth;
      return { ...d, weight: Math.round(w * 100), weightedScore: d.rawScore * w };
    });

    const totalScore = scored.reduce((s, d) => s + d.weightedScore, 0);
    const grade = computeGrade(totalScore);
    const warnings = generateWarnings(scored, input.kbCoverage);

    scoredClaims.push({
      claim: cs.claim,
      sources: cs.sources,
      dimensions: scored,
      totalScore: Math.round(totalScore * 10) / 10,
      grade,
      warnings,
    });
  }

  const overallScore =
    scoredClaims.length > 0
      ? Math.round(
          (scoredClaims.reduce((s, c) => s + c.totalScore, 0) /
            scoredClaims.length) *
            10
        ) / 10
      : 0;

  const report = renderReport({
    claims: scoredClaims,
    overallScore,
    kbCoverage: input.kbCoverage,
    weightAdjustment: `评分权重使用固定配置（信源权威性 ${Math.round(weights.authority * 100)}% / 多源一致性 ${Math.round(weights.consistency * 100)}% / 信息时效性 ${Math.round(weights.timeliness * 100)}% / 引用深度 ${Math.round(weights.citationDepth * 100)}%）`,
    generatedAt: new Date().toISOString().replace("T", " ").slice(0, 19),
  });

  process.stdout.write(report);
}

function readStdin(): Promise<string> {
  return new Promise((resolve) => {
    let data = "";
    process.stdin.setEncoding("utf-8");
    process.stdin.on("readable", () => {
      let chunk: string | null;
      while ((chunk = process.stdin.read()) !== null) data += chunk;
    });
    process.stdin.on("end", () => resolve(data));
  });
}

function buildScoringPrompt(
  cs: ClaimWithSources,
  kbCoverage: number
): string {
  const sourcesText = cs.sources
    .map(
      (s, i) =>
        `[${i + 1}] ${s.title}\n    URL: ${s.url}\n    域名: ${s.domain}\n    摘要: ${s.snippet}\n    知识库状态: ${s.kbStatus}${s.kbScore != null ? ` (分数: ${s.kbScore})` : ""}\n    发布日期: ${s.publishDate ?? "未知"}`
    )
    .join("\n\n");

  return `你是一个事实核查评分员。请对以下声明进行可信度评分。

## 声明
${cs.claim.text}

## 上下文
${cs.claim.context}

## 收集到的来源 (共 ${cs.sources.length} 个)
${sourcesText}

## 验证搜索查询
${cs.verificationQueries.join("\n")}

## 知识库覆盖率
${Math.round(kbCoverage * 100)}%

## 评分要求
请对所有 4 个维度逐一打分（rawScore 0-100），并提供简短中文理由：

1. **信源权威性**: 来源的域名信誉、机构资质。知识库中标记为 trusted 的来源应得高分，untrusted 得低分，unknown 根据域名 TLD 和知名度判断
2. **多源一致性**: 多个独立来源对同一事实的吻合程度。多个权威来源一致 = 高，相互矛盾 = 低
3. **信息时效性**: 发布时间。近期发布或标注了数据年份 = 高，无日期或年代久远 = 低
4. **引用深度**: 是否有原始数据或一手资料支撑。包含具体数据来源、原始文献引用 = 高，无引用链 = 低`;
}

function fallbackDimensions(cs: {
  sources: Array<{ kbStatus: string }>;
}): DimensionScore[] {
  const trustedCount = cs.sources.filter(
    (s) => s.kbStatus === "matched"
  ).length;
  const rawAuth = trustedCount > 0 ? 85 : 50;
  return [
    {
      name: "信源权威性",
      rawScore: rawAuth,
      weight: 0,
      weightedScore: 0,
      reasoning: "降级评分：基于知识库匹配状态粗略估计",
    },
    {
      name: "多源一致性",
      rawScore: 50,
      weight: 0,
      weightedScore: 0,
      reasoning: "降级评分：LLM 调用失败，使用默认值",
    },
    {
      name: "信息时效性",
      rawScore: 50,
      weight: 0,
      weightedScore: 0,
      reasoning: "降级评分：LLM 调用失败，使用默认值",
    },
    {
      name: "引用深度",
      rawScore: 50,
      weight: 0,
      weightedScore: 0,
      reasoning: "降级评分：LLM 调用失败，使用默认值",
    },
  ];
}

function generateWarnings(
  dimensions: DimensionScore[],
  kbCoverage: number
): string[] {
  const warnings: string[] = [];
  if (kbCoverage < 0.1) {
    warnings.push("知识库几乎为空，信源权威性完全依赖 AI 推断");
  }
  const authDim = dimensions.find((d) => d.name === "信源权威性");
  if (authDim && authDim.rawScore < 40) {
    warnings.push("信源权威性评分较低，结论可能来自不可靠来源");
  }
  const consistDim = dimensions.find((d) => d.name === "多源一致性");
  if (consistDim && consistDim.rawScore < 40) {
    warnings.push("多源一致性评分较低，不同来源之间存在显著矛盾");
  }
  return warnings;
}

function renderFallbackReport(input: VerifyInput): void {
  const report = renderReport({
    claims: input.claims.map((cs) => ({
      claim: cs.claim,
      sources: cs.sources,
      dimensions: fallbackDimensions(cs).map((d) => ({
        ...d,
        weight: 25,
        weightedScore: d.rawScore * 0.25,
      })),
      totalScore: Math.round(fallbackDimensions(cs).reduce((s, d) => s + d.rawScore * 0.25, 0) * 10) / 10,
      grade: "D" as const,
      warnings: ["未使用结构化评分（LLM 不可用），可信度判断仅供参考"],
    })),
    overallScore: 50,
    kbCoverage: input.kbCoverage,
    weightAdjustment: "评分未使用 LLM，权重使用默认均分",
    generatedAt: new Date().toISOString().replace("T", " ").slice(0, 19),
  });
  process.stdout.write(report);
}

function renderReport(report: {
  claims: ScoredClaim[];
  overallScore: number;
  kbCoverage: number;
  weightAdjustment: string;
  generatedAt: string;
}): string {
  const lines: string[] = [];

  lines.push("# 事实核查报告");
  lines.push(
    `生成时间：${report.generatedAt}`
  );
  lines.push(
    `知识库覆盖率：${Math.round(report.kbCoverage * 100)}%  ${coverageLabel(report.kbCoverage)}`
  );
  lines.push("");
  lines.push("---");
  lines.push("");

  for (let i = 0; i < report.claims.length; i++) {
    const c = report.claims[i];
    lines.push(
      `## 声明 ${i + 1}/${report.claims.length}：${c.claim.text}`
    );
    lines.push("");

    lines.push("### 信源分析");
    if (c.sources.length > 0) {
      lines.push("");
      lines.push("| # | 来源 | 域名 | 知识库 | 摘要 |");
      lines.push("|---|------|------|--------|------|");
      for (let j = 0; j < c.sources.length; j++) {
        const s = c.sources[j];
        const kbLabel =
          s.kbStatus === "matched"
            ? `🟢 可信 (${s.kbScore})`
            : s.kbStatus === "unmatched"
              ? "🔴 不可信"
              : "🟡 未知";
        lines.push(
          `| ${j + 1} | ${s.title} | ${s.domain} | ${kbLabel} | ${s.snippet.slice(0, 80)} |`
        );
      }
    } else {
      lines.push("");
      lines.push("（无来源）");
    }

    lines.push("");
    lines.push("### 评分");
    lines.push("");
    lines.push("| 维度 | 权重 | 原始分 | 加权分 | 理由 |");
    lines.push("|------|------|--------|--------|------|");
    const emoji: Record<string, string> = {
      信源权威性: "🔗",
      多源一致性: "🤝",
      信息时效性: "⏱️",
      引用深度: "📖",
    };
    for (const d of c.dimensions) {
      const e = emoji[d.name] ?? "";
      lines.push(
        `| ${e} ${d.name} | ${d.weight}% | ${d.rawScore} | ${Math.round(d.weightedScore * 10) / 10} | ${d.reasoning} |`
      );
    }

    lines.push("");
    const gradeEmoji =
      c.grade === "A"
        ? "🟢"
        : c.grade === "B"
          ? "🔵"
          : c.grade === "C"
            ? "🟡"
            : c.grade === "D"
              ? "🟠"
              : "🔴";
    lines.push(
      `**综合得分：${c.totalScore} / 100  —  等级 ${c.grade}** ${gradeEmoji}`
    );

    if (c.warnings.length > 0) {
      lines.push("");
      lines.push("### ⚠️ 注意");
      for (const w of c.warnings) {
        lines.push(`- ${w}`);
      }
    }

    lines.push("");
    lines.push("---");
    lines.push("");
  }

  lines.push("## 综合总览");
  lines.push("");
  lines.push("| 声明 | 得分 | 等级 | 关键风险 |");
  lines.push("|------|------|------|----------|");
  for (const c of report.claims) {
    const topRisk = c.warnings.length > 0 ? c.warnings[0] : "—";
    lines.push(
      `| ${c.claim.text.slice(0, 40)} | ${c.totalScore} | ${c.grade} | ${topRisk} |`
    );
  }
  lines.push("");
  lines.push(`**整体可信度：${report.overallScore} / 100**`);
  lines.push("");
  lines.push(`> ${report.weightAdjustment}`);

  return lines.join("\n");
}

main().catch((e) => {
  process.stderr.write("verify.ts 执行失败: " + String(e) + "\n");
  process.exit(1);
});
