#!/usr/bin/env npx tsx
import { readFileSync, writeFileSync, existsSync } from "fs";
import { resolve } from "path";

interface KbEntry {
  pattern: string;
  level: "trusted" | "caution" | "untrusted";
  score: number;
  category: string;
  note: string;
}

const LEVEL_SCORE: Record<string, number> = {
  trusted: 95,
  caution: 50,
  untrusted: 10,
};

function parseMd(mdPath: string): KbEntry[] {
  const content = readFileSync(mdPath, "utf-8");
  const lines = content.split("\n");
  const entries: KbEntry[] = [];
  let inTable = false;

  for (const line of lines) {
    const trimmed = line.trim();

    if (trimmed.startsWith("|-") || trimmed.startsWith("| -")) continue;
    if (trimmed.includes("域名/URL模式") && trimmed.includes("可信等级")) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;
    if (!trimmed.startsWith("|")) continue;

    if (trimmed.includes("(示例)")) continue;

    const parts = trimmed.split("|");
    // Drop leading empty (before first |) and trailing empty (after last |)
    const cells = parts.slice(1, -1).map((c) => c.trim());
    if (cells.length < 4) {
      console.warn(`列数不足 (${cells.length})，跳过行: ${trimmed.slice(0, 60)}`);
      continue;
    }

    const [pattern, level, category, ...rest] = cells;
    const note = rest.join(" | ") || "";
    if (!LEVEL_SCORE[level]) {
      console.warn(`未知等级 "${level}"，跳过: ${pattern}`);
      continue;
    }

    entries.push({
      pattern,
      level: level as KbEntry["level"],
      score: LEVEL_SCORE[level],
      category,
      note: note ?? "",
    });
  }

  return entries;
}

function main(): void {
  const root = process.argv[2] ? resolve(process.argv[2]) : process.cwd();
  const mdPath = resolve(root, "knowledge", "sources.md");
  const jsonPath = resolve(root, "knowledge", "sources.json");

  if (!existsSync(mdPath)) {
    console.error(`知识库 Markdown 文件不存在: ${mdPath}`);
    process.exit(1);
  }

  const entries = parseMd(mdPath);
  writeFileSync(jsonPath, JSON.stringify({ entries }, null, 2), "utf-8");
  console.log(`已生成 ${jsonPath} (${entries.length} 条记录)`);
}

main();
