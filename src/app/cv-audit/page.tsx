"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { UploadCard } from "@/components/cv-audit/upload-card";
import { AuditResultView } from "@/components/cv-audit/audit-result";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useLanguage } from "@/contexts/LanguageContext";
import type { AuditResult } from "@/lib/cv-audit/types";

export default function CvAuditPage() {
  const { pick } = useLanguage();
  const [result, setResult] = useState<AuditResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(file: File, target: string) {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      if (target.trim()) body.append("target", target.trim());
      const res = await fetch("/api/cv-audit", { method: "POST", body });
      const json = (await res.json()) as { success: boolean; data?: AuditResult; error?: string };
      if (!res.ok || !json.success || !json.data) {
        setError(json.error ?? pick("تعذّر فحص الملف.", "The audit could not read that file."));
        return;
      }
      setResult(json.data);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setError(pick("انقطع الاتصال. جرّب مرة أخرى.", "The connection dropped. Try again."));
    } finally {
      setBusy(false);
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
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{pick("فحص السيرة الذاتية", "CV audit")}</h1>
          <p className="mt-2 max-w-2xl text-base leading-relaxed text-default-600">
            {pick(
              "ارفع سيرتك واحصل على نتيجة من ٩٠ موزّعة على خمسة محاور، مع ما وجده الفحص وما يجب فعله، وثلاثة تغييرات تبدأ بها.",
              "Upload your CV and get a score out of 90 across five areas, with what the audit found, what to do about it, and the three changes to start with."
            )}
          </p>
        </header>

        {error ? (
          <Card className="mb-4 flex-row items-start gap-3 border-danger-200 bg-danger-50 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden />
            <div>
              <p className="text-sm font-medium text-foreground">{pick("لم نستطع قراءة هذا الملف", "We could not read that file")}</p>
              <p className="mt-1 text-sm text-default-600">{error}</p>
            </div>
          </Card>
        ) : null}

        {!result ? <UploadCard onRun={run} busy={busy} /> : null}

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
            <AuditResultView result={result} />
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setError(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="mt-6 text-sm font-medium text-primary"
            >
              {pick("افحص ملفاً آخر", "Audit another file")}
            </button>
          </>
        ) : null}
      </div>
    </main>
  );
}
