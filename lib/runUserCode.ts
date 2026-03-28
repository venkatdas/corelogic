import vm from "vm";
import type { ProblemDefinition, RunResponse, TestResultRow } from "./types";
import { deepEqual } from "./deepEqual";

const MAX_CODE_LENGTH = 120_000;
const TIMEOUT_MS = 2_500;

function buildSandbox() {
  return {
    console: { log: () => {}, error: () => {}, warn: () => {} },
    Math,
    JSON,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Symbol,
    BigInt,
    Map,
    Set,
    WeakMap,
    WeakSet,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    Infinity,
    NaN,
    undefined,
    Int8Array,
    Uint8Array,
    Uint8ClampedArray,
    Int16Array,
    Uint16Array,
    Int32Array,
    Uint32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
  };
}

function cloneArg(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  try {
    return structuredClone(value);
  } catch {
    return JSON.parse(JSON.stringify(value));
  }
}

export function runProblemTests(
  code: string,
  problem: ProblemDefinition,
): RunResponse {
  if (code.length > MAX_CODE_LENGTH) {
    return { ok: false, error: "Code is too long." };
  }

  const sandbox = vm.createContext(buildSandbox());

  try {
    vm.runInContext(code, sandbox, { timeout: TIMEOUT_MS });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const stack =
      e instanceof Error && e.stack
        ? e.stack.split("\n").slice(0, 12).join("\n")
        : undefined;
    return {
      ok: false,
      error: `While loading your code: ${msg}`,
      ...(stack ? { details: stack } : {}),
    };
  }

  const fn = sandbox[problem.exportName];
  if (typeof fn !== "function") {
    return {
      ok: true,
      exportFound: false,
      results: [],
      passed: 0,
      total: problem.tests.length,
      allPassed: false,
    };
  }

  const results: TestResultRow[] = [];
  let passed = 0;

  for (let i = 0; i < problem.tests.length; i++) {
    const t = problem.tests[i];
    const label = t.id ?? `Test ${i + 1}`;
    const args = t.args.map(cloneArg);

    try {
      const received = Function.prototype.apply.call(fn, undefined, args) as unknown;
      const ok = deepEqual(received, t.expected);
      if (ok) passed++;
      results.push({
        id: label,
        label,
        pass: ok,
        expected: t.expected,
        received,
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      results.push({
        id: label,
        label,
        pass: false,
        error: msg,
        expected: t.expected,
      });
    }
  }

  return {
    ok: true,
    exportFound: true,
    results,
    passed,
    total: problem.tests.length,
    allPassed: passed === problem.tests.length && problem.tests.length > 0,
  };
}
