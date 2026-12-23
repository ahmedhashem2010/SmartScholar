"use client";

import { useMemo, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import type { Finding } from "@/lib/ps-audit/types";

interface Props {
  text: string;
  findings: Finding[];
  onSelect: (finding: Finding) => void;
  activeRuleId: string | null;
}

interface Segment {
  text: string;
  finding?: Finding;
  mark?: number;
}

const flat = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * The statement itself, with the checks marked where they happen.
 *
 * A finding carries the sentence that broke it; this finds that sentence in the
 * paragraph it came from and wraps it, so the mark sits on the student's own
 * words rather than beside a paraphrase.
 */
export function AnnotatedStatement({ text, findings, onSelect, activeRuleId }: Props) {
  const { pick, num } = useLanguage();
  const [hovered, setHovered] = useState<number | null>(null);

  const paragraphs = useMemo(() => {
    const raw = text.split(/\n{2,}/).map(flat).filter(Boolean);
    return raw.map((paragraph, index) => {
      const matches: { start: number; end: number; finding: Finding }[] = [];
      for (const finding of findings) {
        if (!finding.sentence) continue;
        const needle = flat(finding.sentence);
        if (needle.length < 12) continue;
        // The engine may have truncated a long sentence; try the head of it.
        const at =
          paragraph.indexOf(needle) >= 0
            ? paragraph.indexOf(needle)
            : needle.length > 60 && paragraph.indexOf(needle.slice(0, 60)) >= 0
              ? paragraph.indexOf(needle.slice(0, 60))
              : -1;
        if (at < 0) continue;
        const end = at + (paragraph.indexOf(needle) >= 0 ? needle.length : 60);
        if (matches.some((m) => at < m.end && at + needle.length > m.start)) continue;
        matches.push({ start: at, end, finding });
      }
      matches.sort((a, b) => a.start - b.start);

      const segments: Segment[] = [];
      let cursor = 0;
      for (const match of matches) {
        if (match.start > cursor) segments.push({ text: paragraph.slice(cursor, match.start) });
        segments.push({ text: paragraph.slice(match.start, match.end), finding: match.finding });
        cursor = match.end;
      }
      if (cursor < paragraph.length) segments.push({ text: paragraph.slice(cursor) });
      return { index, segments };
    });
  }, [text, findings]);

  const wholeDocument = findings.filter((f) => !f.sentence);
  let mark = 0;

  return (
    <div>
      <div className="mb-5 flex items-baseline justify-between border-b border-border pb-2">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-default-500">
          {pick("بيانك، كما قرأناه", "Your statement, as we read it")}
        </p>
        <p className="text-xs text-default-400">
          {pick("اضغط على أي علامة لشرحها", "Select any mark to read the note")}
        </p>
      </div>

      {wholeDocument.length ? (
        <ul className="mb-6 space-y-2 border-s-2 border-warning-300 ps-3">
          {wholeDocument.map((finding) => (
            <li key={finding.ruleId}>
              <button
                type="button"
                onClick={() => onSelect(finding)}
                className="text-start text-sm leading-relaxed text-default-700 underline decoration-warning-300 decoration-2 underline-offset-4 hover:text-foreground"
              >
                {finding.label}
                <span className="ms-2 text-xs text-default-400">
                  {pick("على مستوى البيان", "whole statement")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div dir="auto" className="space-y-6">
        {paragraphs.map((paragraph) => (
          <div key={paragraph.index} className="relative ps-9">
            <span
              aria-hidden
              className="absolute start-0 top-1 select-none font-serif text-sm text-default-300 tabular-nums"
            >
              {num(paragraph.index + 1)}
            </span>
            <p className="font-serif text-[17px] leading-[1.85] text-foreground">
              {paragraph.segments.map((segment, i) => {
                if (!segment.finding) return <span key={i}>{segment.text}</span>;
                mark += 1;
                const active = activeRuleId === segment.finding.ruleId;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => onSelect(segment.finding!)}
                    onMouseEnter={() => setHovered(mark)}
                    onMouseLeave={() => setHovered(null)}
                    className={[
                      "relative -mx-0.5 rounded-[3px] px-0.5 text-start align-baseline transition-colors",
                      "decoration-clone underline decoration-2 underline-offset-[6px]",
                      active
                        ? "bg-warning-100 decoration-warning-500"
                        : "bg-warning-50 decoration-warning-300 hover:bg-warning-100",
                    ].join(" ")}
                  >
                    {segment.text}
                    <sup className="ms-0.5 select-none align-super text-[10px] font-semibold text-warning-700">
                      {mark}
                    </sup>
                    {hovered === mark ? null : null}
                  </button>
                );
              })}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
