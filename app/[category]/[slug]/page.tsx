import { ProblemWorkspace } from "@/components/problem-workspace";
import {
  getOrderedCategories,
  getProblem,
  listAllProblems,
  loadCategoriesConfig,
} from "@/lib/problems";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type Props = { params: Promise<{ category: string; slug: string }> };

export async function generateStaticParams() {
  return listAllProblems().map((p) => ({
    category: p.category,
    slug: p.slug,
  }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, slug } = await params;
  const problem = getProblem(category, slug);
  if (!problem) return { title: "Problem" };
  return {
    title: `${problem.name} · CoreLogic`,
    description: problem.desc.slice(0, 160),
  };
}

export default async function ProblemPage({ params }: Props) {
  const { category, slug } = await params;
  const problem = getProblem(category, slug);
  if (!problem) notFound();

  const nav = listAllProblems();
  const orderedCategories = getOrderedCategories();
  const { labels: categoryLabels = {} } = loadCategoriesConfig();

  return (
    <ProblemWorkspace
      problem={problem}
      nav={nav}
      category={category}
      slug={slug}
      orderedCategories={orderedCategories}
      categoryLabels={categoryLabels}
    />
  );
}
