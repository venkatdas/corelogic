import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[#0d0f14] px-6 text-[#e8e9f0]">
      <h1 className="text-2xl font-bold">Problem not found</h1>
      <p className="text-sm text-[#7a7d94]">
        That category or slug does not exist in{" "}
        <code className="font-mono text-[#00e5c3]">content/problems</code>.
      </p>
      <Link
        href="/"
        className="rounded-md bg-[#6c63ff] px-4 py-2 text-sm font-bold text-white no-underline"
      >
        Go home
      </Link>
    </div>
  );
}
