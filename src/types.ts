import { z } from "zod";

// ---- 基础类型 ----

export interface Claim {
  id: string;
  text: string;
  context: string;
}

export interface Source {
  url: string;
  domain: string;
  title: string;
  snippet: string;
  publishDate?: string;
  kbStatus: "matched" | "unmatched" | "unknown";
  kbScore?: number;
}

export interface ClaimWithSources {
  claim: Claim;
  sources: Source[];
  verificationQueries: string[];
}

// ---- Zod Schemas (LangChain.js structured output) ----

export const DimensionScoreSchema = z.object({
  name: z.enum(["信源权威性", "多源一致性", "信息时效性", "引用深度"]),
  rawScore: z.number().min(0).max(100).describe("该维度的原始评分 0-100"),
  reasoning: z.string().describe("评分理由，中文，50字以内"),
});

export const ScoredClaimSchema = z.object({
  dimensions: z.array(DimensionScoreSchema).length(4),
});

export const ScoringResultSchema = z.object({
  claims: z.array(ScoredClaimSchema),
});

// ---- 内部类型（计算后） ----

export interface DimensionScore {
  name: string;
  weight: number;
  rawScore: number;
  weightedScore: number;
  reasoning: string;
}

export interface ScoredClaim {
  claim: Claim;
  sources: Source[];
  dimensions: DimensionScore[];
  totalScore: number;
  grade: "A" | "B" | "C" | "D" | "F";
  warnings: string[];
}

export interface VerificationReport {
  claims: ScoredClaim[];
  overallScore: number;
  kbCoverage: number;
  weightAdjustment: string;
  generatedAt: string;
}

// ---- 输入格式（stdin JSON） ----

export const VerifyInputSchema = z.object({
  claims: z.array(
    z.object({
      claim: z.object({
        id: z.string(),
        text: z.string(),
        context: z.string(),
      }),
      sources: z.array(
        z.object({
          url: z.string(),
          domain: z.string(),
          title: z.string(),
          snippet: z.string(),
          publishDate: z.string().optional(),
          kbStatus: z.enum(["matched", "unmatched", "unknown"]),
          kbScore: z.number().optional(),
        })
      ),
      verificationQueries: z.array(z.string()),
    })
  ),
  kbCoverage: z.number().min(0).max(1),
});

export type VerifyInput = z.infer<typeof VerifyInputSchema>;

// ---- 权重计算 ----

export const BASE_WEIGHTS = {
  authority: 0.3,
  consistency: 0.3,
  timeliness: 0.2,
  citationDepth: 0.2,
} as const;

export function computeWeights(kbCoverage: number) {
  const authority = BASE_WEIGHTS.authority;
  return {
    authority,
    consistency: BASE_WEIGHTS.consistency,
    timeliness: BASE_WEIGHTS.timeliness,
    citationDepth: BASE_WEIGHTS.citationDepth,
  };
}

export function computeGrade(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  if (score >= 60) return "C";
  if (score >= 40) return "D";
  return "F";
}

// ---- 知识库条目与域名匹配 ----

export interface KbEntry {
  pattern: string;
  level: "trusted" | "caution" | "untrusted";
  score: number;
  category: string;
  note: string;
}

export function matchDomain(
  domain: string,
  entries: KbEntry[]
): { matched: boolean; entry?: KbEntry } {
  for (const entry of entries) {
    const p = entry.pattern;
    if (p.startsWith("*.")) {
      // Wildcard: *.edu.cn matches tsinghua.edu.cn
      const suffix = p.slice(1); // .edu.cn
      if (domain.endsWith(suffix) || domain === p.slice(2)) {
        return { matched: true, entry };
      }
    } else {
      // Exact match
      if (domain === p) {
        return { matched: true, entry };
      }
    }
  }
  return { matched: false };
}

export function coverageLabel(kbCoverage: number): string {
  if (kbCoverage > 0.5) return "🟢 知识库覆盖良好，权威性判断可靠";
  if (kbCoverage >= 0.1) return "🟡 知识库覆盖不足，部分来源依赖 AI 推断";
  return "🔴 知识库几乎为空，建议手动收录常用来源以提高准确性";
}
