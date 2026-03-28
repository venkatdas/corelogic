export type Example = {
  input: string;
  output: string;
  note?: string;
};

export type Step = {
  title: string;
  code?: string;
  note?: string;
};

export type TestCase = {
  id?: string;
  args: unknown[];
  expected: unknown;
};

export type ProblemDefinition = {
  id: number;
  slug: string;
  category: string;
  name: string;
  difficulty: "easy" | "medium" | "hard";
  tags: string[];
  desc: string;
  examples: Example[];
  constraints: string[];
  steps: Step[];
  starterCode: string;
  /** Function name your solution must define: `function name(...) { }` or `const name = ...` */
  exportName: string;
  tests: TestCase[];
};

export type TestResultRow = {
  id: string;
  label: string;
  pass: boolean;
  expected?: unknown;
  received?: unknown;
  error?: string;
};

export type RunResponse =
  | {
      ok: true;
      exportFound: boolean;
      results: TestResultRow[];
      passed: number;
      total: number;
      allPassed: boolean;
    }
  | { ok: false; error: string; details?: string };
