#!/usr/bin/env npx tsx
import { readFileSync } from "fs";
import { resolve } from "path";
import { matchDomain, type KbEntry } from "../src/types.js";

const domain = process.argv[2];
if (!domain) {
  console.error("Usage: npx tsx scripts/match-domain.ts <domain>");
  process.exit(1);
}

const jsonPath = resolve(process.cwd(), "knowledge", "sources.json");
const { entries } = JSON.parse(readFileSync(jsonPath, "utf-8")) as {
  entries: KbEntry[];
};
const result = matchDomain(domain, entries as KbEntry[]);

if (result.matched && result.entry) {
  console.log(
    JSON.stringify({
      kbStatus:
        result.entry.level === "untrusted" ? "unmatched" : "matched",
      kbScore: result.entry.score,
      category: result.entry.category,
    })
  );
} else {
  console.log(JSON.stringify({ kbStatus: "unknown" }));
}
