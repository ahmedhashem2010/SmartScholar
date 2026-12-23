"use client";

import { useRef, useState } from "react";
import { FileUp, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

interface StatementInputProps {
  onRun: (input: { file?: File; text?: string; limit?: { value: number; unit: "words" | "characters" } }) => void;
  busy: boolean;
}

/**
 * Two ways in, because students have the statement in two places: a file they
 * submitted, or a draft still in a document they would rather paste.
 *
 * The word limit is optional and phrased as a question about their application,
 * because it comes from the form they are filling in, not from us.
 */
export function StatementInput({ onRun, busy }: StatementInputProps) {
  const { pick } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"paste" | "file">("paste");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [limit, setLimit] = useState("");
  const [unit, setUnit] = useState<"words" | "characters">("words");
  const [dragging, setDragging] = useState(false);

  const words = text.trim() ? text.trim().split(/\s+/).filter(Boolean).length : 0;
  const canRun = mode === "paste" ? words >= 40 : Boolean(file);

  return (
    <Card className="gap-5 p-5 sm:p-6">
      <div className="flex gap-1 rounded-lg bg-content2 p-1">
        {(["paste", "file"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={cn(
              "flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              mode === m ? "bg-card text-foreground shadow-soft" : "text-default-500 hover:text-foreground"
            )}
          >
            {m === "paste" ? pick("الصق النص", "Paste the text") : pick("ارفع ملفاً", "Upload a file")}
          </button>
        ))}
      </div>

      {mode === "paste" ? (
        <div>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={10}
            placeholder={pick("الصق بيانك الشخصي هنا…", "Paste your personal statement here…")}
            className="w-full resize-y rounded-xl border border-border bg-background p-4 text-sm leading-relaxed text-foreground placeholder:text-default-400 focus:border-primary focus:outline-none"
          />
          <p className="mt-2 text-xs text-default-500">
            {pick(
              `${words} كلمة. هذا الموقع لا يحفظ نصك.`,
              `${words} ${words === 1 ? "word" : "words"}. This site does not store your text.`
            )}
          </p>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            setFile(e.dataTransfer.files?.[0] ?? null);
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
            <p className="text-base font-semibold text-foreground">{pick("ارفع بيانك", "Upload your statement")}</p>
            <p className="text-sm text-default-500">
              {pick("PDF أو DOCX أو TXT، حتى ٥ ميجابايت.", "PDF, DOCX or TXT, up to 5 MB.")}
            </p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file ? (
            <div className="flex items-center gap-2 rounded-full bg-content2 px-3 py-1.5">
              <span className="max-w-[16rem] truncate text-sm text-foreground" dir="ltr">{file.name}</span>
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
      )}

      <div className="flex flex-wrap items-end justify-between gap-4">
        <label className="flex items-center gap-2 text-sm text-default-600">
          {pick("حد الكلمات في الطلب", "Word limit in the application")}
          <input
            type="number"
            min={1}
            value={limit}
            onChange={(e) => setLimit(e.target.value)}
            placeholder={pick("اختياري", "optional")}
            className="w-24 rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground placeholder:text-default-400 focus:border-primary focus:outline-none"
          />
          <select
            value={unit}
            onChange={(e) => setUnit(e.target.value as "words" | "characters")}
            className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm text-foreground focus:border-primary focus:outline-none"
          >
            <option value="words">{pick("كلمة", "words")}</option>
            <option value="characters">{pick("حرف", "characters")}</option>
          </select>
        </label>
        <Button
          onClick={() =>
            onRun({
              file: mode === "file" ? file ?? undefined : undefined,
              text: mode === "paste" ? text : undefined,
              limit: limit.trim() ? { value: Number(limit), unit } : undefined,
            })
          }
          disabled={!canRun || busy}
          className="gap-2"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          {busy ? pick("جارٍ القراءة…", "Reading it…") : pick("افحص البيان", "Audit the statement")}
        </Button>
      </div>
      <p className="text-xs text-default-500">
        {pick(
          "قواعد ثابتة على الكتابة، لا حكم على شخصك ولا توقع بالقبول.",
          "Fixed rules about the writing. Not a judgement of you and not a prediction of admission."
        )}
      </p>
    </Card>
  );
}
