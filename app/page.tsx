import { defaultProblemPath, listAllProblems } from "@/lib/problems";
import { redirect } from "next/navigation";

export default function Home() {
  const path = defaultProblemPath();
  if (!path) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-2 bg-[#0d0f14] px-6 text-center text-[#c8cad8]">
        <p className="text-lg font-semibold text-[#e8e9f0]">No problems yet</p>
        <p className="max-w-md text-sm text-[#7a7d94]">
          Add JSON files under{" "}
          <code className="rounded bg-[#1a1d27] px-1.5 py-0.5 font-mono text-[#00e5c3]">
            content/problems/&lt;category&gt;/&lt;slug&gt;.json
          </code>
          .
        </p>
        <p className="text-xs text-[#5c6370]">
          Loaded count: {listAllProblems().length}
        </p>
      </div>
    );
  }
  redirect(`/${path.category}/${path.slug}`);
}
