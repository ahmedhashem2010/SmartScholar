/**
 * Types for the CV audit.
 *
 * The audit is deliberately split into two halves:
 *   - `facts`  what the parser could actually read out of the file
 *   - `checks` what the rules could actually judge, each with the evidence it
 *              judged from
 *
 * A check that could not run is `not_checked` with `earned: null`. It is never
 * scored zero, because a rule that did not run has told you nothing about the
 * CV. The score is therefore reported against the points that could be checked,
 * not against 90, and the page says so.
 */

export type Verdict = "good" | "stronger" | "attention" | "not_checked";

export type AreaId = "readability" | "contact" | "bullets" | "fit" | "evidence";

export interface Check {
  id: string;
  area: AreaId;
  /** Short human label, e.g. "Dates for each role". */
  label: string;
  /** Points this check can award. */
  points: number;
  /** Points awarded. `null` means the check could not run. */
  earned: number | null;
  verdict: Verdict;
  /** "What we found" — always a sentence about this CV. */
  found: string;
  /** "What to do" — only when there is something to do. */
  todo?: string;
  /** "Why we could not check" — only when verdict is not_checked. */
  why?: string;
  /** The line from the CV the finding is based on, when there is one. */
  evidence?: string;
}

export interface Area {
  id: AreaId;
  label: string;
  hint: string;
  earned: number;
  /** Points that could be checked (max minus the not-checked points). */
  available: number;
  /** Total points the area is worth when every check can run. */
  max: number;
  checks: Check[];
}

export interface ExperienceEntry {
  label: string;
  org: string | null;
  dateRaw: string;
  bullets: string[];
  line: string;
}

export interface CvFacts {
  name: string | null;
  email: string | null;
  phone: string | null;
  location: string | null;
  links: string[];
  experience: ExperienceEntry[];
  projects: ExperienceEntry[];
  education: string[];
  skills: string[];
  bullets: string[];
  /** How the achievements were written: bullet glyphs, plain lines, or neither. */
  bulletStyle: "bullets" | "paragraph" | "none";
  /** The summary/objective section, joined. Used as evidence for skills. */
  summary: string;
  sections: string[];
  words: number;
}

/** What the reader could pull out of the file, shown as found / missing. */
export interface ReadSummary {
  name: boolean;
  email: boolean;
  phone: boolean;
  location: boolean;
  experience: number;
  projects: number;
  education: number;
  skills: number;
  links: number;
  /** Notes about the reading itself, e.g. "no text layer". */
  notes: string[];
}

export interface Change {
  /** What to do, in one imperative sentence. */
  title: string;
  /** Why it matters, tied to the evidence. */
  detail: string;
  /** Points this is worth, at most. */
  gain: number;
  /** Rough effort, as a phrase a person can plan around. */
  effort: string;
  checkId: string;
}

/** A judgement the model made, kept separate from the rules. */
export interface AiNote {
  area: AreaId;
  verdict: "stronger" | "attention";
  title: string;
  detail: string;
}

export interface AiState {
  status: "off" | "ok" | "failed";
  model?: string;
  notes: AiNote[];
  /** Set when the layer was configured but the call failed. Never shown as an error to the user. */
  error?: string;
}

export interface ParseState {
  status: "ok" | "partial" | "no_text";
  note?: string;
}

export interface AuditResult {
  score: number;
  /** Points that could be checked. Equals 90 when every check ran. */
  available: number;
  /** Always 90. */
  total: number;
  areas: Area[];
  facts: CvFacts;
  read: ReadSummary;
  counts: { good: number; stronger: number; attention: number; notChecked: number };
  topChanges: Change[];
  ai: AiState;
  parse: ParseState;
  /** The text the audit read, shown so the user can compare it with their file. */
  text: string;
}
