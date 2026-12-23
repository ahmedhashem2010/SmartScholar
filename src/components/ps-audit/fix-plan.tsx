"use client";

import { useMemo } from "react";
import { ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { CRITERIA, RULE_CRITERION } from "@/lib/ps-audit/rubric";
import type { AuditResult } from "@/lib/ps-audit/types";

const criterionName = (ruleId: string) =>
  CRITERIA.find((c) => c.id === RULE_CRITERION[ruleId])?.name ?? "";

/**
 * The first thing on the page: the few changes worth making first, ordered by
 * how much of the statement each one touches. It never writes the replacement
 * sentence; it names the move.
 */
export function FixPlan({ result }: { result: AuditResult }) {
  const { pick, num } = useLanguage();

  const items = useMemo(() => {
    const failed = result.groups.flatMap((g) => g.findings).filter((f) => f.status === "fail");
    return failed
      .slice()
      .sort((a, b) => (b.count ?? 1) - (a.count ?? 1))
      .slice(0, 4);
  }, [result]);

  if (!items.length) return null;

  return (
    <section className="border-y-2 border-foreground/85 py-6">
      <div className="mb-5 flex items-baseline justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-default-600">
          {pick("ما يستحق التغيير أولاً", "What to change first")}
        </h2>
        <p className="text-xs text-default-400">{pick("بالترتيب", "in order")}</p>
      </div>

      <ol className="space-y-5">
        {items.map((finding, index) => (
          <li key={finding.ruleId} className="grid grid-cols-[2rem_1fr] gap-3">
            <span className="font-serif text-2xl leading-none text-default-300 tabular-nums">{num(index + 1)}</span>
            <div>
              <p className="text-[15px] leading-relaxed text-foreground">{finding.todo ?? finding.detail}</p>
              {finding.sentence ? (
                <p className="mt-2 border-s-2 border-warning-300 ps-3 font-serif text-[15px] leading-relaxed text-default-600">
                  {finding.sentence.length > 220 ? `${finding.sentence.slice(0, 220).trimEnd()}…` : finding.sentence}
                </p>
              ) : null}
              <p className="mt-2 flex items-center gap-1 text-xs text-default-400">
                <ArrowUpRight className="h-3 w-3" aria-hidden />
                {criterionName(finding.ruleId)}
                {typeof finding.count === "number" && finding.count > 1 ? ` · ${num(finding.count)}` : ""}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
