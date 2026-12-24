"use client";

import { useEffect, useRef, useState } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface UploadCardProps {
  onRun: (file: File, target: string) => void;
  busy: boolean;
}

/**
 * The one screen a visitor sees before anything runs.
 *
 * The target-role field is optional and labelled as such, because a required
 * field here would make the audit refuse to run for anyone who does not have a
 * job description yet — and the rules can still check everything else.
 */
export function UploadCard({ onRun, busy }: UploadCardProps) {
  const { pick } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState("");
  const [dragging, setDragging] = useState(false);
  const [aiNotes, setAiNotes] = useState(false);

  // Whether the model layer is on decides whether the copy below may say the
  // text leaves the server. Without a key it does not, and claiming otherwise
  // would be a lie about what happens to a CV.
  useEffect(() => {
    let live = true;
    fetch("/api/cv-audit")
      .then((r) => r.json())
      .then((j) => {
        if (live && j?.data?.aiNotes) setAiNotes(true);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  function choose(next: File | null) {
    if (!next) return;
    setFile(next);
  }

  return (
    <Card className="gap-5 p-5 sm:p-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          choose(e.dataTransfer.files?.[0] ?? null);
        }}
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-border px-4 py-10 text-center transition-colors",
          dragging && "border-primary bg-primary-50"
        )}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary">
          <FileUp className="h-6 w-6" aria-hidden />
        </div>
        <div className="space-y-1">
          <p className="text-base font-semibold text-foreground">
            {pick("ارفع سيرتك الذاتية", "Upload your CV")}
          </p>
          <p className="text-sm text-default-500">
            {pick("PDF أو DOCX أو TXT، حتى ٥ ميجابايت. الملف يُقرأ ولا يُحفظ.", "PDF, DOCX or TXT, up to 5 MB. The file is read and not stored.")}
          </p>
          {aiNotes ? (
            <p className="text-xs leading-relaxed text-default-500">
              {pick(
                "ملاحظات الكتابة يكتبها مزوّد ذكاء اصطناعي خارجي: يُرسل نص سيرتك إليه بعد حذف اسمك وبريدك وهاتفك وروابطك، وقد يحتفظ به لفترة قصيرة. لا يُرسل شيء قبل أن تضغط «افحص سيرتي».",
                "The writing notes are written by an external AI provider: your CV's text is sent to it with your name, email, phone and links removed, and that provider may keep it briefly. Nothing is sent until you press Run the audit."
              )}
            </p>
          ) : null}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          className="sr-only"
          onChange={(e) => choose(e.target.files?.[0] ?? null)}
        />
        {file ? (
          <div className="flex items-center gap-2 rounded-full bg-content2 px-3 py-1.5">
            <span className="max-w-[16rem] truncate text-sm text-foreground" dir="ltr">
              {file.name}
            </span>
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (inputRef.current) inputRef.current.value = "";
              }}
              className="text-default-500 transition-colors hover:text-danger"
              aria-label={pick("إزالة الملف", "Remove file")}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>
            {pick("اختر ملفاً", "Choose a file")}
          </Button>
        )}
      </div>

      <details className="group rounded-xl border border-border bg-content2 px-4 py-3">
        <summary className="cursor-pointer list-none text-sm font-medium text-foreground">
          {pick("لصق الوظيفة أو المنحة المستهدفة (اختياري)", "Paste the job or scholarship you are targeting (optional)")}
          <span className="ms-2 text-xs font-normal text-default-500">
            {pick("يفتح فحص «ملاءمة الدور»", "unlocks the fit checks")}
          </span>
        </summary>
        <textarea
          value={target}
          onChange={(e) => setTarget(e.target.value)}
          rows={4}
          placeholder={pick("الصق وصف الوظيفة أو المنحة هنا…", "Paste the description here…")}
          className="mt-3 w-full resize-y rounded-lg border border-border bg-background p-3 text-sm text-foreground placeholder:text-default-400 focus:border-primary focus:outline-none"
        />
        <p className="mt-2 text-xs text-default-500">
          {pick(
            "بدون هذا الحقل يظل كل شيء آخر يعمل؛ يُستثنى فحص الملاءمة من النتيجة بدل أن يُخمّن.",
            "Without it everything else still runs; the fit checks are left out of the score rather than guessed."
          )}
        </p>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => file && onRun(file, target)} disabled={!file || busy} className="gap-2">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {busy ? pick("جارٍ الفحص…", "Running the audit…") : pick("افحص سيرتي", "Run the audit")}
        </Button>
        <p className="text-xs text-default-500">
          {pick("قواعد ثابتة، ونتيجة في ثانية. لا حكم على شخصك ولا توقّع بالتوظيف.", "Fixed rules, a result in a second. Not a grade of you and not a hiring prediction.")}
        </p>
      </div>
    </Card>
  );
}
