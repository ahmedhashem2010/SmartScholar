import Link from "next/link";
import { Compass } from "lucide-react";
import { BRAND } from "@/lib/brand";

/**
 * The 404 a student actually lands on. Next's default is a bare "404 | This
 * page could not be found." with no way back, which reads as a broken site —
 * and scholarship links get shared and mistyped constantly.
 *
 * A server component, so the two languages are printed side by side rather than
 * read from the language context.
 */
export default function NotFound() {
  return (
    <main className="page-container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50">
        <Compass className="h-8 w-8 text-primary" />
      </div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-secondary-700 dark:text-secondary-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        This page could not be found
      </h1>
      <p className="mt-2 text-lg font-semibold text-foreground" dir="rtl">
        لم نجد هذه الصفحة
      </p>
      <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground">
        The link may be old, or the address may have a typo. The scholarships themselves are all still there.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link
          href="/scholarships"
          className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          Browse scholarships
        </Link>
        <Link
          href="/dashboard"
          className="rounded-xl border border-border px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
        >
          Go to {BRAND.name}
        </Link>
      </div>
    </main>
  );
}
