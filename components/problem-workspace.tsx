"use client";

import dynamic from "next/dynamic";
import type { OnMount } from "@monaco-editor/react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ProblemListItem } from "@/lib/problems";
import type { ProblemDefinition, RunResponse } from "@/lib/types";

const Editor = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <div className="bg-[#0a0c12] text-[#5c6370] flex h-full min-h-[200px] items-center justify-center text-sm">
      Loading editor…
    </div>
  ),
});

const DIFF_STYLES = {
  easy: { bg: "#0d2e1f", text: "#00c896", dot: "#00c896" },
  medium: { bg: "#2e2000", text: "#f0a500", dot: "#f0a500" },
  hard: { bg: "#2e0d0d", text: "#ff5757", dot: "#ff5757" },
} as const;

function storageKey(category: string, slug: string) {
  return `corelogic-code-${category}-${slug}`;
}

type Props = {
  problem: ProblemDefinition;
  nav: ProblemListItem[];
  category: string;
  slug: string;
  /** Folder names in tab order (from disk + _categories.json). Optional — falls back to nav. */
  orderedCategories?: string[];
  categoryLabels?: Record<string, string>;
};

function categoryTabLabel(
  folder: string,
  labels: Record<string, string>,
): string {
  const raw = labels[folder];
  if (raw) return raw;
  if (!folder) return folder;
  return folder.charAt(0).toUpperCase() + folder.slice(1);
}

export function ProblemWorkspace({
  problem,
  nav,
  category,
  slug,
  orderedCategories = [],
  categoryLabels = {},
}: Props) {
  const [search, setSearch] = useState("");
  /** Sidebar filter: "all" or a folder under content/problems/ */
  const [categoryFilter, setCategoryFilter] = useState<"all" | string>(category);
  const [code, setCode] = useState(problem.starterCode);
  const [output, setOutput] = useState<RunResponse | null>(null);
  const [running, setRunning] = useState(false);
  const runLock = useRef(false);

  useEffect(() => {
    setCategoryFilter(category);
  }, [category]);

  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? window.localStorage.getItem(storageKey(category, slug))
        : null;
    setCode(saved ?? problem.starterCode);
    setOutput(null);
  }, [category, slug, problem.starterCode]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(storageKey(category, slug), code);
      } catch {
        /* quota */
      }
    }, 400);
    return () => window.clearTimeout(t);
  }, [code, category, slug]);

  const countsByCategory = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of nav) {
      m.set(p.category, (m.get(p.category) ?? 0) + 1);
    }
    return m;
  }, [nav]);

  /** Server should pass this; if missing/empty, derive unique categories from the list */
  const categoryTabs = useMemo(() => {
    if (orderedCategories.length > 0) return orderedCategories;
    const u = [...new Set(nav.map((p) => p.category))];
    return u.sort();
  }, [orderedCategories, nav]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list =
      categoryFilter === "all"
        ? nav
        : nav.filter((p) => p.category === categoryFilter);

    if (q) {
      list = list.filter((p) => {
        if (p.name.toLowerCase().includes(q)) return true;
        if (p.slug.toLowerCase().includes(q)) return true;
        if (p.tags.some((t) => t.toLowerCase().includes(q))) return true;
        if (String(p.id).includes(q)) return true;
        return false;
      });
    }

    const hasCurrent = list.some(
      (p) => p.category === category && p.slug === slug,
    );
    if (!hasCurrent) {
      const cur = nav.find((p) => p.category === category && p.slug === slug);
      if (cur) list = [cur, ...list];
    }

    return list;
  }, [nav, search, categoryFilter, category, slug]);

  const runCode = useCallback(async () => {
    if (runLock.current) return;
    runLock.current = true;
    setRunning(true);
    setOutput(null);
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, slug, code }),
      });
      const data = (await res.json()) as RunResponse;
      setOutput(data);
    } catch (e) {
      setOutput({
        ok: false,
        error: e instanceof Error ? e.message : "Request failed",
      });
    } finally {
      runLock.current = false;
      setRunning(false);
    }
  }, [category, slug, code]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        void runCode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [runCode]);

  const handleEditorMount: OnMount = useCallback((_editor, monaco) => {
    monaco.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      noSyntaxValidation: false,
      noSemanticValidation: false,
      noSuggestionDiagnostics: true,
    });
    monaco.languages.typescript.javascriptDefaults.setCompilerOptions({
      allowJs: true,
      checkJs: false,
      target: monaco.languages.typescript.ScriptTarget.ES2022,
      module: monaco.languages.typescript.ModuleKind.ESNext,
      moduleResolution: monaco.languages.typescript.ModuleResolutionKind.NodeJs,
    });
  }, []);

  const resetStarter = useCallback(() => {
    setCode(problem.starterCode);
    try {
      window.localStorage.removeItem(storageKey(category, slug));
    } catch {
      /* ignore */
    }
  }, [problem.starterCode, category, slug]);

  return (
    <div
      className="grid h-[100dvh] overflow-hidden text-[#e8e9f0]"
      style={{
        gridTemplateColumns: "260px 1fr",
        gridTemplateRows: "52px 1fr",
        background: "#0d0f14",
        fontFamily: "'Segoe UI', system-ui, sans-serif",
      }}
    >
      <header
        className="col-span-full flex items-center justify-between gap-3 border-b border-[#2a2d3e] px-5"
        style={{ background: "#13151c" }}
      >
        <Link href="/" className="flex items-center gap-2 no-underline">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#6c63ff] text-xs font-extrabold text-white">
            CL
          </div>
          <span className="text-[15px] font-extrabold tracking-tight text-[#e8e9f0]">
            Core<span className="text-[#6c63ff]">Logic</span>
          </span>
        </Link>
        <nav className="flex min-w-0 max-w-[min(560px,52vw)] flex-1 gap-1 overflow-x-auto py-0.5 [scrollbar-width:thin]">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`shrink-0 rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors ${
              categoryFilter === "all"
                ? "bg-[#6c63ff] text-white"
                : "bg-transparent text-[#7a7d94] hover:text-[#e8e9f0]"
            }`}
          >
            All ({nav.length})
          </button>
          {categoryTabs.map((cat) => {
            const n = countsByCategory.get(cat) ?? 0;
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`shrink-0 rounded-md px-2.5 py-1 text-[12px] font-semibold transition-colors ${
                  active
                    ? "bg-[#6c63ff] text-white"
                    : "bg-transparent text-[#7a7d94] hover:text-[#e8e9f0]"
                }`}
              >
                {categoryTabLabel(cat, categoryLabels)} ({n})
              </button>
            );
          })}
        </nav>
        <div className="flex w-[200px] items-center gap-2 rounded-lg border border-[#2a2d3e] bg-[#1a1d27] px-2.5 py-1">
          <span className="text-[#7a7d94]">⌕</span>
          <input
            className="w-full border-0 bg-transparent text-xs text-[#e8e9f0] outline-none placeholder:text-[#5c6370]"
            placeholder="Search problems…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </header>

      <aside
        className="overflow-y-auto border-r border-[#2a2d3e] px-2 py-2.5"
        style={{ background: "#13151c" }}
      >
        <div className="mb-1.5 flex items-baseline justify-between gap-2 px-2 pb-1">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#7a7d94]">
            Problems
          </span>
          <span className="text-[9px] text-[#5c6370]">
            {filtered.length} shown
          </span>
        </div>
        {filtered.map((p) => {
          const active = p.category === category && p.slug === slug;
          const diff = DIFF_STYLES[p.difficulty];
          return (
            <Link
              key={`${p.category}-${p.slug}`}
              href={`/${p.category}/${p.slug}`}
              className="mb-0.5 flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 no-underline"
              style={{
                background: active ? "#1e2135" : "transparent",
              }}
            >
              <span className="min-w-[2.25rem] shrink-0 text-right font-mono text-[10px] font-bold tabular-nums text-[#7a7d94]">
                {p.id}
              </span>
              <span className="min-w-0 flex-1">
                {categoryFilter === "all" && (
                  <span className="mb-0.5 block truncate text-[9px] uppercase tracking-wide text-[#5c6370]">
                    {categoryTabLabel(p.category, categoryLabels)}
                  </span>
                )}
                <span
                  className="block truncate text-xs font-medium leading-tight"
                  style={{ color: active ? "#6c63ff" : "#e8e9f0" }}
                >
                  {p.name}
                </span>
              </span>
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ background: diff.dot }}
              />
            </Link>
          );
        })}
        {filtered.length === 0 && (
          <div className="px-2 py-2 text-xs text-[#7a7d94]">No results</div>
        )}
      </aside>

      <main
        className="grid min-h-0 overflow-hidden"
        style={{ gridTemplateRows: "1fr minmax(220px, 38%)" }}
      >
        <div
          className="grid min-h-0 border-b border-[#2a2d3e]"
          style={{ gridTemplateColumns: "1fr 1fr" }}
        >
          <div className="overflow-y-auto px-5 py-5">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#6c63ff]">
              Problem Statement
            </div>
            <h1 className="mb-2.5 text-lg font-extrabold leading-tight tracking-tight">
              {problem.name}
            </h1>
            <div className="mb-3.5 flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold"
                style={{
                  background: DIFF_STYLES[problem.difficulty].bg,
                  color: DIFF_STYLES[problem.difficulty].text,
                }}
              >
                {problem.difficulty}
              </span>
              {problem.tags.map((t) => (
                <span
                  key={t}
                  className="rounded-full bg-[#1e2135] px-2 py-0.5 font-mono text-[10px] text-[#9b9fc4]"
                >
                  {t}
                </span>
              ))}
            </div>
            <div className="mb-2 text-[10px] font-bold uppercase tracking-wide text-[#7a7d94]">
              Description
            </div>
            <p className="mb-3 text-[13px] leading-relaxed text-[#c8cad8]">
              {problem.desc}
            </p>
            <div className="mb-2 mt-3.5 text-[10px] font-bold uppercase tracking-wide text-[#7a7d94]">
              Examples
            </div>
            {problem.examples.map((ex, i) => (
              <div
                key={i}
                className="mb-2 rounded-lg border border-[#2a2d3e] border-l-[3px] border-l-[#6c63ff] bg-[#1a1d27] px-3 py-2.5 font-mono text-xs leading-relaxed"
              >
                <div className="mb-1 text-[10px] font-bold text-[#7a7d94]">
                  Example {i + 1}
                </div>
                <div>
                  <span className="text-[#7a7d94]">Input: </span>
                  <span className="text-[#00e5c3]">{ex.input}</span>
                </div>
                <div>
                  <span className="text-[#7a7d94]">Output: </span>
                  <span className="text-[#f0a500]">{ex.output}</span>
                </div>
                {ex.note && (
                  <div>
                    <span className="text-[#7a7d94]">Note: </span>
                    <span className="text-[#9b9fc4]">{ex.note}</span>
                  </div>
                )}
              </div>
            ))}
            <div className="mb-2 mt-3.5 text-[10px] font-bold uppercase tracking-wide text-[#7a7d94]">
              Constraints
            </div>
            <ul className="list-none p-0">
              {problem.constraints.map((c, i) => (
                <li
                  key={i}
                  className="flex gap-2 py-0.5 font-mono text-xs text-[#7a7d94]"
                >
                  <span className="mt-1 text-[8px] text-[#6c63ff]">◆</span>
                  {c}
                </li>
              ))}
            </ul>
          </div>

          <div className="overflow-y-auto border-l border-[#2a2d3e] px-5 py-5">
            <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-[#6c63ff]">
              Core Logic
            </div>
            {problem.steps.map((step, i) => (
              <div
                key={i}
                className="mb-2 rounded-lg border border-[#2a2d3e] border-l-[3px] border-l-[#6c63ff] bg-[#1a1d27] px-3.5 py-3"
              >
                <div className="mb-0.5 font-mono text-[9px] font-bold tracking-wide text-[#6c63ff]">
                  STEP {i + 1}
                </div>
                <div className="mb-1 text-[13px] font-bold">{step.title}</div>
                {step.note && (
                  <div className="mt-1 text-xs leading-relaxed text-[#7a7d94]">
                    {step.note}
                  </div>
                )}
                {step.code && (
                  <pre className="mt-1.5 whitespace-pre-wrap break-all rounded-md bg-[rgba(0,229,195,0.07)] px-2.5 py-1.5 font-mono text-[11.5px] text-[#00e5c3]">
                    {step.code}
                  </pre>
                )}
              </div>
            ))}
          </div>
        </div>

        <div
          className="grid min-h-0 overflow-hidden"
          style={{ gridTemplateRows: "38px 1fr", background: "#13151c" }}
        >
          <div className="flex items-center gap-1.5 border-b border-[#2a2d3e] px-3.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f56]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#ffbd2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#27c93f]" />
            <span className="ml-2 min-w-0 flex-1 font-mono text-[11px] text-[#7a7d94]">
              <span className="text-[#9b9fc4]">Editor · </span>
              {problem.name.replace(/\s+/g, "").replace(/[()]/g, "")}.js
            </span>
            <button
              type="button"
              className="mr-2 shrink-0 rounded-md border-0 bg-transparent px-2 py-1 text-[11px] font-semibold text-[#7a7d94] hover:text-[#e8e9f0]"
              onClick={resetStarter}
            >
              Reset
            </button>
            <button
              type="button"
              className="shrink-0 rounded-md border-0 bg-[#6c63ff] px-3.5 py-1.5 text-xs font-bold text-white shadow-[0_0_0_1px_rgba(108,99,255,0.35)] hover:opacity-95 disabled:opacity-50"
              onClick={() => void runCode()}
              disabled={running}
              title="Run your code against all tests (⌘ Enter or Ctrl+Enter)"
            >
              {running ? "… Running" : "▶ Run tests"}
            </button>
          </div>
          <div
            className="grid min-h-0 overflow-hidden"
            style={{ gridTemplateColumns: "1fr 280px" }}
          >
            <div className="min-h-0 overflow-hidden bg-[#0a0c12]">
              <Editor
                height="100%"
                theme="vs-dark"
                defaultLanguage="javascript"
                path={`${category}/${slug}.js`}
                value={code}
                onChange={(v) => setCode(v ?? "")}
                onMount={handleEditorMount}
                options={{
                  minimap: { enabled: false },
                  fontSize: 12.5,
                  lineHeight: 22,
                  scrollBeyondLastLine: false,
                  wordWrap: "on",
                  tabSize: 2,
                  padding: { top: 12 },
                }}
              />
            </div>
            <div
              className="grid min-h-0 overflow-hidden border-l border-[#2a2d3e]"
              style={{ gridTemplateRows: "34px 1fr" }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-[#2a2d3e] px-3 py-1">
                <div className="flex min-w-0 items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[#7a7d94]">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#00c896]" />
                  Tests
                </div>
                <button
                  type="button"
                  className="shrink-0 rounded bg-[#6c63ff] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white hover:opacity-95 disabled:opacity-50"
                  onClick={() => void runCode()}
                  disabled={running}
                  title="Same as ▶ Run tests in the editor bar"
                >
                  Run
                </button>
              </div>
              <div className="overflow-y-auto px-3 py-3 font-mono text-xs leading-relaxed">
                {!output && (
                  <div className="space-y-2 text-[#5c6370]">
                    <p className="m-0">
                      {
                        "// Run: purple ▶ Run tests (editor toolbar, top-right of this panel), or ⌘↵ / Ctrl+↵"
                      }
                    </p>
                    <p className="m-0 text-[11px] text-[#5c6370]">
                      The editor underlines syntax issues. Test results and server
                      errors appear here — not a full IDE, but wrong answers show
                      expected vs received.
                    </p>
                  </div>
                )}
                {output && !output.ok && (
                  <div className="space-y-2 text-[#ff5757]">
                    <div className="whitespace-pre-wrap break-words">
                      → {output.error}
                    </div>
                    {output.details && (
                      <pre className="mt-1 max-h-40 overflow-auto rounded border border-[#2a2d3e] bg-[#0a0c12] p-2 text-[10px] leading-relaxed text-[#ff9f9f]">
                        {output.details}
                      </pre>
                    )}
                  </div>
                )}
                {output && output.ok && !output.exportFound && (
                  <div className="text-[#ff5757]">
                    Define a function named{" "}
                    <code className="text-[#00e5c3]">{problem.exportName}</code>{" "}
                    in your code.
                  </div>
                )}
                {output && output.ok && output.exportFound && (
                  <>
                    <div
                      className={`mb-3 font-bold ${
                        output.allPassed ? "text-[#00c896]" : "text-[#f0a500]"
                      }`}
                    >
                      {output.passed}/{output.total} passed
                      {output.allPassed ? " — all correct" : ""}
                    </div>
                    {output.results.map((r, i) => (
                      <div key={i} className="mb-3">
                        <div className="text-[#7a7d94]">{r.label}</div>
                        {r.error ? (
                          <div className="whitespace-pre-wrap break-words font-bold text-[#ff5757]">
                            → Error: {r.error}
                          </div>
                        ) : (
                          <div
                            className={`font-bold ${
                              r.pass ? "text-[#00c896]" : "text-[#ff5757]"
                            }`}
                          >
                            → {r.pass ? "PASS" : "FAIL"}
                          </div>
                        )}
                        {!r.pass && !r.error && (
                          <div className="mt-1 text-[11px] text-[#7a7d94]">
                            expected:{" "}
                            <span className="text-[#f0a500]">
                              {JSON.stringify(r.expected)}
                            </span>
                            <br />
                            received:{" "}
                            <span className="text-[#00e5c3]">
                              {JSON.stringify(r.received)}
                            </span>
                          </div>
                        )}
                      </div>
                    ))}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
