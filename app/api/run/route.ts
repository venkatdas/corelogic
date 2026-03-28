import { NextResponse } from "next/server";
import { getProblem } from "@/lib/problems";
import { runProblemTests } from "@/lib/runUserCode";

export const runtime = "nodejs";

type Body = {
  category?: string;
  slug?: string;
  code?: string;
};

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const category = typeof body.category === "string" ? body.category.trim() : "";
  const slug = typeof body.slug === "string" ? body.slug.trim() : "";
  const code = typeof body.code === "string" ? body.code : "";

  if (!category || !slug) {
    return NextResponse.json(
      { ok: false, error: "Missing category or slug." },
      { status: 400 },
    );
  }

  const problem = getProblem(category, slug);
  if (!problem) {
    return NextResponse.json({ ok: false, error: "Problem not found." }, { status: 404 });
  }

  const result = runProblemTests(code, problem);
  if (!result.ok) {
    return NextResponse.json(result, { status: 400 });
  }

  return NextResponse.json(result);
}
