/**
 * The statement audit: read the text, run the checklist, return what failed.
 *
 * There is deliberately no model layer here. The research behind this rubric
 * measured a rule-based quality judgement at 74.5% agreement with published
 * human judgement, where answering "strong" to everything agrees 94.5%. Adding
 * a model to produce a verdict would move the same unsupported claim to a
 * different engine, so the product does not make one.
 */

import { runChecks, splitParagraphs, splitSentences, words } from "./engine";
import { GROUPS, NOT_ASSESSED, RUBRIC_VERSION, SOURCES } from "./rubric";
import type { AuditResult } from "./types";

export type { AuditResult, Finding, Group, CheckStatus, GroupId } from "./types";
export { GROUPS, RULES, RUBRIC_VERSION, SOURCES } from "./rubric";
export { runChecks, splitSentences, splitParagraphs, words } from "./engine";

export interface AuditInput {
  /** The limit the application imposes, if the student gave one. */
  limit?: { value: number; unit: "words" | "characters" };
}

export function auditStatement(text: string, input: AuditInput = {}): AuditResult {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  const { groups, passed, failed, notChecked, total } = runChecks(clean, input.limit);

  const labelled = groups.map((g) => {
    const meta = GROUPS.find((x) => x.id === g.id)!;
    return { ...g, label: meta.label, hint: meta.hint };
  }).filter((g) => g.findings.length > 0);

  return {
    passed,
    failed,
    notChecked,
    total,
    groups: labelled,
    facts: {
      words: words(clean).length,
      characters: clean.length,
      sentences: splitSentences(clean).length,
      paragraphs: splitParagraphs(clean).length,
      limit: input.limit,
    },
    notAssessed: NOT_ASSESSED,
    sources: SOURCES,
    text: clean,
    rubricVersion: RUBRIC_VERSION,
  };
}
