"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";

/**
 * What a student sees when a page throws. Without this file Next shows its own
 * "Application error: a client-side exception has occurred", which tells the
 * person nothing and offers no way forward.
 *
 * It says what happened in plain words, keeps the rest of the site reachable,
 * and gives the one action that usually works.
 */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // Keep the digest in the console so a report can be matched to the server log.
    console.error("Page error", error.digest ?? "", error.message);
  }, [error]);

  return (
    <main className="page-container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive/10">
        <AlertTriangle className="h-8 w-8 text-destructive" />
      </div>
      <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
        Something went wrong on this page
      </h1>
      <p className="mt-2 text-lg font-semibold text-foreground" dir="rtl">
        حدث خطأ في هذه الصفحة
      </p>
      <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground">
        Nothing you saved was lost. Try the page again — if it keeps happening, come back in a few minutes.
      </p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <button
          onClick={reset}
          className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="rounded-xl border border-border px-5 py-3 text-sm font-semibold text-foreground transition hover:bg-muted"
        >
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
