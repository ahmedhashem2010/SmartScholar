"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ExternalLink, HelpCircle, Info, Quote } from "lucide-react";
import { Card } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { AuditResult, Finding } from "@/lib/ps-audit/types";

const SOURCE_LABEL: Record<string, string> = {
  vcu: "VCU Career Services",
  utaustin: "UT Austin",
  bowdoin: "Bowdoin College",
};

function FindingRow({ finding }: { finding: Finding }) {
  const { pick } = useLanguage();
  const failed = finding.status === "fail";
  const skipped = finding.status === "not_checked";
  const Icon = failed ? AlertCircle : skipped ? HelpCircle : CheckCircle2;
  const tone = failed ? "text-danger" : skipped ? "text-default-500" : "text-success";

  return (
    <div className="border-t border-divider px-5 py-4 first:border-t-0 sm:px-6">
      <div className="flex items-start gap-2">
        <Icon className={cn("mt-0.5 h-4 w-4 shrink-0", tone)} aria-hidden />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className={cn("text-sm font-semibold", failed ? "text-foreground" : "text-foreground")}>{finding.label}</p>
            <span className={cn("text-xs font-medium", tone)}>
              {failed
                ? pick("لم ينجح", "Failed")
                : skipped
                  ? pick("تعذّر الفحص", "Could not check")
                  : pick("نجح", "Passed")}
            </span>
          </div>

          <p className="mt-1 text-sm leading-relaxed text-default-600">{finding.detail}</p>

          {finding.sentence ? (
            <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-content2 px-2.5 py-2 text-sm leading-relaxed text-default-700">
              <Quote className="mt-0.5 h-3 w-3 shrink-0 text-default-400" aria-hidden />
              <span dir="auto">{finding.sentence}</span>
            </p>
          ) : null}

          {finding.todo ? (
            <p className="mt-2 text-sm leading-relaxed text-default-600">
              <span className="font-medium text-foreground">{pick("ما يجب فعله: ", "What to do: ")}</span>
              {finding.todo}
            </p>
          ) : null}

          {finding.why ? (
            <p className="mt-1.5 text-sm text-default-500">{finding.why}</p>
          ) : null}

          <p className="mt-2 border-s-2 border-border ps-2.5 text-xs leading-relaxed text-default-500">
            <span className="font-medium text-default-600">{SOURCE_LABEL[finding.basis.source] ?? finding.basis.source}</span>
            {" \u00b7 "}
            {finding.basis.criterion}
            {": "}
            <span className="italic">&ldquo;{finding.basis.quote}&rdquo;</span>
          </p>
        </div>
      </div>
    </div>
  );
}

export function StatementAuditView({ result }: { result: AuditResult }) {
  const { pick, num } = useLanguage();
  const [showText, setShowText] = useState(false);
  const { passed, notChecked, total, facts } = result;

  return (
    <div className="space-y-5 animate-fade-in-up">
      <Card className="gap-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-default-500">{pick("فحوص نجحت", "Checks passed")}</p>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className="text-5xl font-bold tabular-nums text-foreground">{num(passed)}</span>
              <span className="text-xl font-semibold text-default-500">/ {num(total)}</span>
            </p>
            <p className="mt-1 text-xs text-default-500">
              {pick(
                `${num(notChecked)} فحصاً تعذّر تشغيله، وخرج من العدّ.`,
                `${num(notChecked)} check${notChecked === 1 ? "" : "s"} could not run and ${notChecked === 1 ? "is" : "are"} not scored.`
              )}
            </p>
          </div>
          <p className="max-w-md text-sm leading-relaxed text-default-600">
            {pick(
              `هذا عدّ للفحوص التي نجحت من ${num(total)} فحصاً، وليس درجة على جودة بيانك. القواعد تعدّ ما يمكن عدّه: حدود، وأخطاء سطحية، وعبارات، ووجود عناصر.`,
              `This counts the checks that passed out of ${num(total)}. It is not a score for the quality of your statement: the rules count what can be counted — limits, surface errors, phrases, and whether something is there at all.`
            )}
          </p>
        </div>
        <ProgressBar
          value={total === 0 ? 0 : (passed / total) * 100}
          max={100}
          size="lg"
          color={passed / Math.max(1, total) >= 0.8 ? "success" : passed / Math.max(1, total) >= 0.5 ? "primary" : "warning"}
          animated={false}
        />
        <p className="text-sm text-default-600">
          {pick(
            `${num(facts.words)} كلمة · ${num(facts.characters)} حرفاً · ${num(facts.paragraphs)} فقرة · ${num(facts.sentences)} جملة${facts.limit ? ` · الحد ${num(facts.limit.value)} ${facts.limit.unit === "words" ? "كلمة" : "حرف"}` : ""}`,
            `${num(facts.words)} words \u00b7 ${num(facts.characters)} characters \u00b7 ${num(facts.paragraphs)} paragraphs \u00b7 ${num(facts.sentences)} sentences${facts.limit ? ` \u00b7 limit ${num(facts.limit.value)} ${facts.limit.unit}` : ""}`
          )}
        </p>
      </Card>

      <Card className="gap-2 border-warning-200 bg-warning-50">
        <div className="flex items-center gap-2">
          <Info className="h-4 w-4 text-warning-700" aria-hidden />
          <p className="text-base font-semibold text-foreground">{pick("ما لا يحكم عليه هذا الفحص", "What this does not judge")}</p>
        </div>
        <ul className="list-disc space-y-1.5 ps-5 text-sm leading-relaxed text-default-700">
          {result.notAssessed.map((item) => <li key={item}>{item}</li>)}
        </ul>
        <p className="text-xs leading-relaxed text-default-600">
          {pick(
            "قِيس حكم آلي على الجودة مقابل أحكام بشرية منشورة فكانت الموافقة ٧٤٫٥٪، بينما الإجابة «قوي» لكل بيان توافق ٩٤٫٥٪. لذلك لا تُصدر هذه الأداة حكماً على الجودة.",
            "A rule-based quality judgement was measured against published human judgements: 74.5% agreement, where answering \u201cstrong\u201d to everything agrees 94.5%. So this tool does not issue a quality verdict."
          )}
        </p>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-foreground">{pick("الفحوص", "The checks")}</h2>
        {result.groups.map((group) => (
          <div key={group.id} className="space-y-2">
            <div>
              <p className="text-sm font-semibold text-foreground">{group.label}</p>
              <p className="text-xs text-default-500">{group.hint}</p>
            </div>
            <Card className="gap-0 overflow-hidden p-0">
              {group.findings.map((f) => <FindingRow key={f.ruleId} finding={f} />)}
            </Card>
          </div>
        ))}
      </div>

      <Card className="gap-3">
        <p className="text-base font-semibold text-foreground">{pick("من أين جاءت هذه القواعد", "Where these rules come from")}</p>
        <p className="text-sm leading-relaxed text-default-600">
          {pick(
            "كل فحص يقتبس سطراً من أحد هذه المستندات، والمصدر مكتوب تحت الفحص نفسه.",
            "Every check quotes a line from one of these documents, and the source is printed under the check."
          )}
        </p>
        <ul className="space-y-2">
          {result.sources.map((s) => (
            <li key={s.id} className="text-sm text-default-600">
              <a href={s.url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-medium text-primary">
                {s.name}
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
              <span className="text-default-500">{" \u00b7 "}{s.title}</span>
            </li>
          ))}
        </ul>
      </Card>

      <div>
        <button
          type="button"
          onClick={() => setShowText((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primary"
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform", showText && "rotate-180")} aria-hidden />
          {pick("أظهر النص الذي قرأناه", "Show the text we read")}
        </button>
        {showText ? (
          <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-xl bg-content2 p-4 text-xs leading-relaxed text-default-600" dir="auto">
            {result.text}
          </pre>
        ) : null}
      </div>

      <p className="text-xs leading-relaxed text-default-500">
        {pick(`القواعد: ${result.rubricVersion}`, `Rubric ${result.rubricVersion}`)}
      </p>
    </div>
  );
}
