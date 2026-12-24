"use client";

import { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, HelpCircle, Info, Quote, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { CRITERIA, RULE_CRITERION } from "@/lib/ps-audit/rubric";
import type { AuditResult, Finding } from "@/lib/ps-audit/types";
import type { ReaderNotesResult } from "@/lib/ps-audit/ai";
import { AnnotatedStatement } from "./annotated-statement";
import { CriteriaBands } from "./criteria-bands";
import { FixPlan } from "./fix-plan";

const SOURCE_LABEL: Record<string, string> = {
  vcu: "VCU Career Services",
  utaustin: "UT Austin",
  bowdoin: "Bowdoin College",
};

const criterionName = (ruleId: string) =>
  CRITERIA.find((c) => c.id === RULE_CRITERION[ruleId])?.name ?? "";

function NoteCard({ finding, onClose }: { finding: Finding; onClose: () => void }) {
  const { pick, num } = useLanguage();
  return (
    <div className="border-s-2 border-warning-500 bg-warning-50/60 px-4 py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[15px] font-semibold text-foreground">{finding.label}</p>
          <p className="mt-0.5 text-xs uppercase tracking-[0.12em] text-default-400">{criterionName(finding.ruleId)}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={pick("إغلاق", "Close")}
          className="rounded-md p-1 text-default-400 hover:bg-default-100 hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-foreground">{finding.detail}</p>
      {finding.sentence ? (
        <p className="mt-3 flex gap-2 font-serif text-[15px] leading-relaxed text-default-700">
          <Quote className="mt-1 h-3.5 w-3.5 shrink-0 text-default-300" aria-hidden />
          {finding.sentence}
        </p>
      ) : null}
      {finding.todo ? (
        <p className="mt-3 text-[15px] leading-relaxed text-foreground">
          <span className="font-medium">{pick("ما تفعله:", "What to do: ")}</span>
          {finding.todo}
        </p>
      ) : null}
      <p className="mt-3 border-s border-border ps-3 text-xs leading-relaxed text-default-500">
        {SOURCE_LABEL[finding.basis.source] ?? finding.basis.source} · {finding.basis.criterion}: “{finding.basis.quote}”
      </p>
      {typeof finding.count === "number" && finding.count > 1 ? (
        <p className="mt-2 text-xs text-default-400">{num(finding.count)}</p>
      ) : null}
    </div>
  );
}

function ReaderNotes({
  notes,
  onRetry,
  busy = false,
}: {
  notes: ReaderNotesResult;
  onRetry?: () => void;
  busy?: boolean;
}) {
  const { pick, num } = useLanguage();
  if (!notes.available) {
    return (
      <div className="max-w-xl border-s-2 border-warning-200 ps-4">
        <p className="text-sm leading-relaxed text-default-600">{notes.reason}</p>
        <p className="mt-2 text-sm leading-relaxed text-default-500">
          {pick(
            "القارئ يعمل على سعة مجانية مشتركة، فيجيب طلباً واحداً كل مرة. النص لم يُحفظ ولم يُرسل إن لم تصل المحاولة. الفحوص أعلاه لم تتأثر.",
            "The reader runs on free shared capacity, so it answers one request at a time. Your text was not stored, and if the request never reached the provider it was not sent. The checks above are unaffected."
          )}
        </p>
        {onRetry ? (
          <button
            type="button"
            onClick={onRetry}
            disabled={busy}
            className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
          >
            {busy ? pick("جارٍ القراءة…", "Reading it…") : pick("جرّب مرة أخرى", "Try again")}
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div className="space-y-6">
      {notes.priorities.length ? (
        <ol className="space-y-3">
          {notes.priorities.map((priority) => (
            <li key={priority.order} className="text-[15px] leading-relaxed text-foreground">
              <span className="me-2 font-serif text-default-300 tabular-nums">{num(priority.order)}</span>
              {priority.change}
              <span className="ms-2 text-xs text-default-400">{CRITERIA.find((c) => c.id === priority.criterion)?.name}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <div className="space-y-4">
        {notes.paragraphs.map((paragraph) => (
          <div key={paragraph.index} className="grid grid-cols-[2rem_1fr] gap-2">
            <span className="font-serif text-sm text-default-300 tabular-nums">{num(paragraph.index)}</span>
            <p className="text-[15px] leading-relaxed text-default-700">
              {paragraph.does}
              {paragraph.earns ? null : (
                <span className="ms-2 rounded bg-danger-50 px-1.5 py-0.5 text-xs font-medium text-danger-600">
                  {pick("لا تستحق مكانها", "does not earn its place")}
                </span>
              )}
              {paragraph.missing ? <span className="mt-1 block text-sm text-default-500">{paragraph.missing}</span> : null}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatementAuditView({
  result,
  notes,
  notesBusy = false,
  onAskNotes,
}: {
  result: AuditResult;
  notes?: ReaderNotesResult;
  notesBusy?: boolean;
  onAskNotes?: () => void;
}) {
  const { pick, num } = useLanguage();
  const [selected, setSelected] = useState<Finding | null>(null);
  const { passed, notChecked, total, facts } = result;

  const failed = useMemo(
    () => result.groups.flatMap((g) => g.findings).filter((f) => f.status === "fail"),
    [result]
  );

  return (
    <div className="animate-fade-in-up space-y-12">
      <header>
        <p className="text-sm font-medium uppercase tracking-[0.14em] text-default-500">
          {pick("فحوص نجحت", "Checks passed")}
        </p>
        <p className="mt-2 flex items-baseline gap-2">
          <span className="font-serif text-6xl leading-none text-foreground tabular-nums">{num(passed)}</span>
          <span className="text-2xl text-default-400">/ {num(total)}</span>
        </p>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-default-600">
          {pick(
            `هذا عدّ للفحوص التي نجحت من ${num(total)}، وليس درجة على جودة بيانك. ${num(notChecked)} فحصاً تعذّر تشغيله ولم يُحسب.`,
            `This counts the checks that passed out of ${num(total)}. It is not a score for the quality of your statement. ${num(notChecked)} check${notChecked === 1 ? "" : "s"} could not run and ${notChecked === 1 ? "is" : "are"} not counted.`
          )}
        </p>
        <p className="mt-2 text-xs text-default-400">
          {pick(
            `${num(facts.words)} كلمة · ${num(facts.characters)} حرفاً · ${num(facts.paragraphs)} فقرة · ${num(facts.sentences)} جملة`,
            `${num(facts.words)} words · ${num(facts.characters)} characters · ${num(facts.paragraphs)} paragraphs · ${num(facts.sentences)} sentences`
          )}
        </p>
      </header>

      <FixPlan result={result} />

      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
        <AnnotatedStatement
          text={result.text}
          findings={failed}
          activeRuleId={selected?.ruleId ?? null}
          onSelect={setSelected}
        />
        <aside className="lg:sticky lg:top-6 lg:self-start">
          {selected ? (
            <NoteCard finding={selected} onClose={() => setSelected(null)} />
          ) : (
            <div className="border-s-2 border-border ps-3 text-sm leading-relaxed text-default-500">
              {pick(
                "اضغط على أي جملة موسومة في البيان لتقرأ ما وجده الفحص فيها، والسطر الذي بُني عليه.",
                "Select any marked sentence in the statement to read what the check found and the rubric line behind it."
              )}
            </div>
          )}
        </aside>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between border-b border-border pb-2">
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-default-600">
            {pick("ملاحظات قارئ", "A reader's notes")}
          </h2>
          <p className="text-xs text-default-400">
            {notes?.available
              ? pick("على المسودة، لا على الكاتب", "on the draft, not on the writer")
              : pick("بالطلب", "on request")}
          </p>
        </div>
        {notes ? (
          <ReaderNotes notes={notes} onRetry={onAskNotes} busy={notesBusy} />
        ) : (
          <div className="max-w-xl border-s-2 border-warning-200 ps-4">
            <p className="text-sm leading-relaxed text-default-600">
              {pick(
                "هذا الموقع لا يحفظ نصك. إذا طلبت ملاحظات قارئ، يُرسل البيان إلى مزوّد ذكاء اصطناعي خارجي ليكتبها، وقد يحتفظ بالنص لفترة قصيرة. لا يُرسل شيء ما لم تضغط الزر.",
                "This site does not store your text. If you ask for a reader's notes, the statement is sent to an external AI provider that writes them, and that provider may keep the text briefly. Nothing is sent unless you press the button."
              )}
            </p>
            {onAskNotes ? (
              <button
                type="button"
                onClick={onAskNotes}
                disabled={notesBusy}
                className="mt-3 inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
              >
                {notesBusy
                  ? pick("جارٍ القراءة…", "Reading it…")
                  : pick("اطلب ملاحظات قارئ", "Ask for a reader's notes")}
              </button>
            ) : null}
          </div>
        )}
      </section>

      <CriteriaBands result={result} />

      <section className="bg-danger-50/60 px-5 py-5">
        <p className="flex items-center gap-2 text-sm font-semibold text-danger-700">
          <AlertCircle className="h-4 w-4" aria-hidden />
          {pick("ما لا يحكم فيه هذا الفحص", "What this does not judge")}
        </p>
        <ul className="mt-3 space-y-2">
          {result.notAssessed.map((line) => (
            <li key={line} className="text-sm leading-relaxed text-default-700">
              {line}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-sm leading-relaxed text-default-600">
          {pick(
            "قِيس حكم آلي على الجودة مقابل أحكام بشرية منشورة: اتفاق ٧٤٫٥٪، بينما الإجابة «قوي» عن كل شيء تتفق ٩٤٫٥٪. لذلك لا تصدر هذه الأداة حكماً على الجودة.",
            "A rule-based quality judgement was measured against published human judgements: 74.5% agreement, where answering “strong” to everything agrees 94.5%. So this tool does not issue a quality verdict."
          )}
        </p>
      </section>

      <details className="group">
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium text-default-600 hover:text-foreground">
          <Info className="h-4 w-4" aria-hidden />
          {pick(`كل الفحوص (${num(total)})`, `Every check (${num(total)})`)}
        </summary>
        <div className="mt-6 space-y-10">
          {result.groups.map((group) => (
            <div key={group.id}>
              <p className="text-sm font-semibold text-foreground">{group.label}</p>
              <p className="mb-3 text-sm text-default-500">{group.hint}</p>
              <ul className="divide-y divide-border">
                {group.findings.map((finding) => (
                  <li key={finding.ruleId} className="py-3">
                    <div className="flex items-start gap-3">
                      {finding.status === "pass" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success-600" aria-hidden />
                      ) : finding.status === "fail" ? (
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger-600" aria-hidden />
                      ) : (
                        <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-default-400" aria-hidden />
                      )}
                      <div className="min-w-0">
                        <p className={cn("text-sm font-medium", finding.status === "fail" ? "text-foreground" : "text-default-700")}>
                          {finding.label}
                        </p>
                        <p className="mt-0.5 text-sm leading-relaxed text-default-500">{finding.detail}</p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
