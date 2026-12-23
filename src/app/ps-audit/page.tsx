"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { StatementInput } from "@/components/ps-audit/statement-input";
import { StatementAuditView } from "@/components/ps-audit/audit-view";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/contexts/LanguageContext";
import type { AuditResult } from "@/lib/ps-audit/types";
import type { ReaderNotesResult } from "@/lib/ps-audit/ai";

export default function StatementAuditPage() {
  const { pick } = useLanguage();
  const [result, setResult] = useState<AuditResult | null>(null);
  const [notes, setNotes] = useState<ReaderNotesResult | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [notesBusy, setNotesBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastInput, setLastInput] = useState<{ file?: File; text?: string; limit?: { value: number; unit: "words" | "characters" } } | null>(null);

  async function run(input: { file?: File; text?: string; limit?: { value: number; unit: "words" | "characters" } }) {
    setBusy(true);
    setError(null);
    setResult(null);
    setNotes(undefined);
    setLastInput(input);
    try {
      const res = await fetch("/api/ps-audit", { method: "POST", body: buildForm(input) });
      const json = (await res.json()) as { success: boolean; data?: AuditResult; error?: string };
      if (!res.ok || !json.success || !json.data) {
        setError(json.error ?? pick("تعذّر فحص البيان.", "The audit could not read that statement."));
        return;
      }
      setResult(json.data);
      setNotes(json.data.notes);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(pick("انقطع الاتصال. جرّب مرة أخرى.", "The connection dropped. Try again."));
    } finally {
      setBusy(false);
    }
  }

  function buildForm(input: { file?: File; text?: string; limit?: { value: number; unit: "words" | "characters" } }) {
    const body = new FormData();
    if (input.file) body.append("file", input.file);
    if (input.text) body.append("text", input.text);
    if (input.limit) {
      body.append("limit", String(input.limit.value));
      body.append("limitUnit", input.limit.unit);
    }
    return body;
  }

  /** The reader only runs when the student asks for it, never on submit. */
  async function askForNotes() {
    if (!lastInput) return;
    setNotesBusy(true);
    try {
      const body = buildForm(lastInput);
      body.append("reader", "1");
      const res = await fetch("/api/ps-audit", { method: "POST", body });
      const json = (await res.json()) as { success: boolean; data?: AuditResult };
      if (res.ok && json.success && json.data) setNotes(json.data.notes);
    } catch {
      setNotes(undefined);
    } finally {
      setNotesBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <Link
          href="/dashboard/documents"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-default-500 transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4 rtl:rotate-180" aria-hidden />
          {pick("المستندات", "Documents")}
        </Link>

        <header className="mb-6">
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">
            {pick("فحص البيان الشخصي", "Personal statement audit")}
          </h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-default-600">
            {pick(
              "الصق بيانك أو ارفعه، وسنمرّ عليه بقائمة فحوص: حدود الطلب، والأخطاء السطحية، والعبارات المستهلكة، ووجود عناصر مثل ذكر البرنامج. كل فحص لم ينجح يعرض الجملة التي كسرته والسطر الذي بُني عليه.",
              "Paste or upload your statement and we run it against a list of checks: the application's limits, surface errors, stock phrases, and whether the expected parts are there. Every check that fails shows the sentence that broke it and the rubric line behind it."
            )}
          </p>
        </header>

        {error ? (
          <Card className="mb-4 flex-row items-start gap-3 border-danger-200 bg-danger-50 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
            <div>
              <p className="text-sm font-medium text-foreground">{pick("لم نستطع قراءة هذا البيان", "We could not read that statement")}</p>
              <p className="mt-1 text-sm text-default-600">{error}</p>
            </div>
          </Card>
        ) : null}

        {!result ? <StatementInput onRun={run} busy={busy} /> : null}

        {busy ? (
          <div className="mt-6 space-y-4">
            <Card className="gap-4">
              <Skeleton className="h-10 w-32" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </Card>
            {[0, 1, 2].map((i) => (
              <Card key={i} className="gap-3">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-full" />
              </Card>
            ))}
          </div>
        ) : null}

        {result ? (
          <>
            <StatementAuditView result={result} notes={notes} notesBusy={notesBusy} onAskNotes={askForNotes} />
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setError(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="mt-6 text-sm font-medium text-primary"
            >
              {pick("افحص بياناً آخر", "Audit another statement")}
            </button>
          </>
        ) : null}
      </div>
    </main>
  );
}
