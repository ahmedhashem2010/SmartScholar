"use client";

import { useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { CRITERIA, RULE_CRITERION } from "@/lib/ps-audit/rubric";
import type { AuditResult } from "@/lib/ps-audit/types";
import { cn } from "@/lib/utils";

/**
 * The nine rubric criteria, each with its own standing, weakest first.
 *
 * A criterion with no rule behind it is shown as unjudged rather than hidden:
 * dropping it would read as a pass.
 */
export function CriteriaBands({ result }: { result: AuditResult }) {
  const { pick, num } = useLanguage();

  const bands = useMemo(() => {
    const findings = result.groups.flatMap((g) => g.findings);
    return CRITERIA.map((criterion) => {
      const mine = findings.filter((f) => RULE_CRITERION[f.ruleId] === criterion.id);
      const checked = mine.filter((f) => f.status !== "not_checked").length;
      const passed = mine.filter((f) => f.status === "pass").length;
      const failed = mine.filter((f) => f.status === "fail");
      return { criterion, checked, passed, failed, ratio: checked === 0 ? 2 : passed / checked };
    }).sort((a, b) => a.ratio - b.ratio || b.failed.length - a.failed.length);
  }, [result]);

  return (
    <section>
      <div className="mb-4 flex items-baseline justify-between border-b border-border pb-2">
        <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-default-600">
          {pick("المحاور", "The criteria")}
        </h2>
        <p className="text-xs text-default-400">{pick("الأضعف أولاً", "Weakest first")}</p>
      </div>

      <div className="divide-y divide-border">
        {bands.map(({ criterion, checked, passed, failed }) => {
          const unjudged = checked === 0;
          const tone = unjudged
            ? "text-default-400"
            : passed === checked
              ? "text-success-600"
              : passed === 0
                ? "text-danger-600"
                : "text-warning-600";
          return (
            <div key={criterion.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto] sm:items-baseline sm:gap-6">
              <div>
                <p className="text-[15px] font-medium text-foreground">{criterion.name}</p>
                <p className="mt-0.5 text-sm text-default-500">{criterion.about}</p>
                {failed.length ? (
                  <p className="mt-2 text-sm text-default-600">
                    {failed.map((f) => f.label).join(" · ")}
                  </p>
                ) : null}
              </div>
              <div className="flex items-baseline gap-1 sm:justify-end">
                {unjudged ? (
                  <span className={cn("text-sm", tone)}>{pick("لا حكم", "not judged")}</span>
                ) : (
                  <>
                    <span className={cn("text-2xl font-semibold tabular-nums", tone)}>{num(passed)}</span>
                    <span className="text-sm text-default-400">/ {num(checked)}</span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
