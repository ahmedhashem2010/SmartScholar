/**
 * Types for the personal statement audit.
 *
 * This is a CHECKLIST, not a score. Each check either passes, fails with the
 * sentence that broke it, or could not run. There is no points system and no
 * quality verdict anywhere in this shape, because the measured agreement with
 * human judgement does not support one — see `report.md` in the research that
 * produced this rubric.
 */

export type CheckStatus = "pass" | "fail" | "not_checked";

export type GroupId = "requirements" | "mechanics" | "language" | "content" | "structure";

export type SourceId = "vcu" | "utaustin" | "bowdoin";

export interface Basis {
  source: SourceId;
  criterion: string;
  /** The rubric line, quoted verbatim from the university's own document. */
  quote: string;
}

export interface Finding {
  ruleId: string;
  group: GroupId;
  label: string;
  status: CheckStatus;
  /** What the check counted, in one sentence. */
  detail: string;
  /** The offending sentence, when there is one. */
  sentence?: string;
  /** How many occurrences were found. */
  count?: number;
  /** The rubric line this check comes from. */
  basis: Basis;
  /** What to do about it. Only on a failure. */
  todo?: string;
  /** Why the check could not run. Only when status is not_checked. */
  why?: string;
}

export interface Group {
  id: GroupId;
  label: string;
  hint: string;
  findings: Finding[];
}

export interface AuditResult {
  /** Checks that passed, out of the checks that could run. Not a quality score. */
  passed: number;
  failed: number;
  notChecked: number;
  total: number;
  groups: Group[];
  facts: {
    words: number;
    characters: number;
    sentences: number;
    paragraphs: number;
    limit?: { value: number; unit: "words" | "characters" };
  };
  /** What this audit does not judge, in the product's own words. */
  notAssessed: string[];
  sources: { id: SourceId; name: string; title: string; url: string }[];
  text: string;
  rubricVersion: string;
  /** The model's reader notes, when a provider is configured. */
  notes?: import("./ai").ReaderNotesResult;
}
