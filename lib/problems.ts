import fs from "fs";
import path from "path";
import type { ProblemDefinition } from "./types";

const ROOT = path.join(process.cwd(), "content", "problems");

/** Optional: content/problems/_categories.json — your order & labels for tabs */
export type CategoriesConfigFile = {
  /** Tab order (folder names under content/problems/). Omitted folders append A–Z. */
  order?: string[];
  /** Pretty names: { "arrays": "Arrays & math" } */
  labels?: Record<string, string>;
};

function isSkippableDir(name: string) {
  return name.startsWith("_") || name.startsWith(".");
}

export function loadCategoriesConfig(): CategoriesConfigFile {
  const file = path.join(ROOT, "_categories.json");
  if (!fs.existsSync(file)) return {};
  try {
    const raw = fs.readFileSync(file, "utf8");
    return JSON.parse(raw) as CategoriesConfigFile;
  } catch {
    return {};
  }
}

export function getCategories(): string[] {
  if (!fs.existsSync(ROOT)) return [];
  return fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !isSkippableDir(d.name))
    .map((d) => d.name)
    .sort();
}

/** Folders from disk merged with optional `order` in _categories.json */
export function getOrderedCategories(): string[] {
  const discovered = getCategories();
  const { order = [] } = loadCategoriesConfig();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const c of order) {
    if (discovered.includes(c) && !seen.has(c)) {
      out.push(c);
      seen.add(c);
    }
  }
  for (const c of [...discovered].sort()) {
    if (!seen.has(c)) out.push(c);
  }
  return out;
}

export function getProblemSlugs(category: string): string[] {
  const dir = path.join(ROOT, category);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter(
      (f) =>
        f.endsWith(".json") &&
        !f.startsWith("_") &&
        !f.startsWith("."),
    )
    .map((f) => f.replace(/\.json$/, ""))
    .sort();
}

export function getProblem(
  category: string,
  slug: string,
): ProblemDefinition | null {
  const file = path.join(ROOT, category, `${slug}.json`);
  if (!fs.existsSync(file)) return null;
  const raw = fs.readFileSync(file, "utf8");
  return JSON.parse(raw) as ProblemDefinition;
}

export type ProblemListItem = {
  category: string;
  slug: string;
  id: number;
  name: string;
  difficulty: ProblemDefinition["difficulty"];
  tags: string[];
};

export function listAllProblems(): ProblemListItem[] {
  const out: ProblemListItem[] = [];
  for (const category of getCategories()) {
    for (const slug of getProblemSlugs(category)) {
      const p = getProblem(category, slug);
      if (!p) continue;
      out.push({
        category,
        slug,
        id: p.id,
        name: p.name,
        difficulty: p.difficulty,
        tags: p.tags,
      });
    }
  }
  return out.sort((a, b) => {
    if (a.id !== b.id) return a.id - b.id;
    return `${a.category}/${a.slug}`.localeCompare(`${b.category}/${b.slug}`);
  });
}

export function defaultProblemPath(): { category: string; slug: string } | null {
  const all = listAllProblems();
  if (all.length === 0) return null;
  return { category: all[0].category, slug: all[0].slug };
}
