/**
 * The engine: it runs the rules in `rubric.ts` and nothing else.
 *
 * Every check answers a question with a countable answer, and a failing check
 * returns the sentence that broke it so the student can see the problem in
 * their own words. No check produces a quality verdict, and none is weighted:
 * the result is a count of checks passed.
 */

import { COMMON_CAPITALS, LISTS, RULES, RUBRIC_VERSION, type Rule } from "./rubric";
import type { CheckStatus, Finding, Group, GroupId } from "./types";

const ABBREV = /\b(Mr|Mrs|Ms|Dr|St|vs|etc|e\.g|i\.e|U\.S|No|Vol|pp)\.$/i;

export function splitSentences(text: string): string[] {
  const flat = text.replace(/\s+/g, " ").trim();
  const parts = flat.split(/(?<=[.!?])\s+/);
  const out: string[] = [];
  for (const part of parts) {
    if (out.length && ABBREV.test(out[out.length - 1]!)) out[out.length - 1] = `${out[out.length - 1]} ${part}`;
    else out.push(part);
  }
  return out.map((s) => s.trim()).filter(Boolean);
}

export function words(text: string): string[] {
  return text.match(/[A-Za-z][A-Za-z'\u2019-]*/g) ?? [];
}

export function splitParagraphs(text: string): string[] {
  return text.replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
}

/** The sentence containing a given index, for evidence. */
function sentenceAt(sentences: string[], needle: string): string | undefined {
  const lower = needle.toLowerCase();
  const hit = sentences.find((s) => s.toLowerCase().includes(lower));
  return hit ? hit.slice(0, 240) : undefined;
}

function quote(value: string): string {
  return `\u201c${value}\u201d`;
}

interface Outcome {
  status: CheckStatus;
  detail: string;
  sentence?: string;
  count?: number;
  why?: string;
}

type Runner = (text: string, sentences: string[], rule: Rule, limit?: { value: number; unit: "words" | "characters" }) => Outcome;

const pass = (detail: string, count = 0): Outcome => ({ status: "pass", detail, count });
const fail = (detail: string, count: number, sentence?: string): Outcome => ({ status: "fail", detail, count, sentence });

function countPhrase(text: string, phrase: string): number {
  const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(^|[^\\w])${escaped}([^\\w]|$)`, "gi");
  return (text.match(re) ?? []).length;
}

const RUNNERS: Record<string, Runner> = {
  word_limit(text, _s, _r, limit) {
    if (!limit || limit.unit !== "words") {
      return { status: "not_checked", detail: "No word limit was given.", why: "Add the word limit from the application to check this." };
    }
    const n = words(text).length;
    return n <= limit.value
      ? pass(`${n} words, against a limit of ${limit.value}.`, n)
      : fail(`${n} words, ${n - limit.value} over the limit of ${limit.value}.`, n);
  },

  character_limit(text, _s, _r, limit) {
    if (!limit || limit.unit !== "characters") {
      return { status: "not_checked", detail: "No character limit was given.", why: "Add the character limit from the application to check this." };
    }
    const n = text.length;
    return n <= limit.value
      ? pass(`${n} characters, against a limit of ${limit.value}.`, n)
      : fail(`${n} characters, ${n - limit.value} over the limit of ${limit.value}.`, n);
  },

  contractions(text, sentences) {
    const hits = text.match(/\b\w+(?:n't|'re|'ve|'ll|'d|'m|\u2019re|\u2019ve|\u2019ll|\u2019d|\u2019m|\u2019t)\b/gi) ?? [];
    if (!hits.length) return pass("No contractions found.");
    return fail(`${hits.length} contraction${hits.length === 1 ? "" : "s"} found (${hits.slice(0, 4).join(", ")}).`, hits.length, sentenceAt(sentences, hits[0]!));
  },

  doubled_words(text, sentences) {
    const hits = text.match(/\b(\w+)\s+\1\b/gi) ?? [];
    if (!hits.length) return pass("No doubled words.");
    return fail(`${hits.length} doubled word${hits.length === 1 ? "" : "s"} (${hits.slice(0, 3).join(", ")}).`, hits.length, sentenceAt(sentences, hits[0]!));
  },

  missing_space(text, sentences) {
    const hits = text.match(/[.,;:][A-Za-z]/g) ?? [];
    if (!hits.length) return pass("Spacing after punctuation is correct.");
    return fail(`${hits.length} place${hits.length === 1 ? "" : "s"} where punctuation runs into the next word (${hits.slice(0, 3).join(", ")}).`, hits.length, sentenceAt(sentences, hits[0]!));
  },

  double_space(text, sentences) {
    const hits = text.match(/ {2,}/g) ?? [];
    if (!hits.length) return pass("No double spaces.");
    return fail(`${hits.length} place${hits.length === 1 ? "" : "s"} with more than one space.`, hits.length, sentenceAt(sentences, "  "));
  },

  misspellings(text, sentences) {
    const found = LISTS.misspellings.filter((w) => countPhrase(text, w) > 0);
    if (!found.length) return pass("None of the common misspellings appear.");
    return fail(`${found.length} common misspelling${found.length === 1 ? "" : "s"} (${found.join(", ")}).`, found.length, sentenceAt(sentences, found[0]!));
  },

  all_caps(text, sentences) {
    const hits = (text.match(/\b[A-Z]{4,}\b/g) ?? []).filter((w) => !["NASA", "IEEE", "USA", "UK", "MCAT", "LSAT", "GPA", "ICU"].includes(w));
    if (!hits.length) return pass("No shouted words.");
    return fail(`${hits.length} word${hits.length === 1 ? "" : "s"} in full capitals (${hits.slice(0, 3).join(", ")}).`, hits.length, sentenceAt(sentences, hits[0]!));
  },

  initial_i(_text, sentences, rule) {
    if (sentences.length < 6) return { status: "not_checked", detail: "Too few sentences to judge.", why: "There were fewer than six sentences." };
    const maxShare = Number(rule.params?.maxShare ?? 0.6);
    const starting = sentences.filter((s) => /^i\b/i.test(s)).length;
    const share = starting / sentences.length;
    const detail = `${starting} of ${sentences.length} sentences start with \u201cI\u201d (${Math.round(share * 100)}%).`;
    return share <= maxShare ? pass(detail, starting) : fail(detail, starting, sentences.find((s) => /^i\b/i.test(s))?.slice(0, 240));
  },

  repeated_openings(_text, sentences, rule) {
    if (sentences.length < 4) return { status: "not_checked", detail: "Too few sentences to judge.", why: "There were fewer than four sentences." };
    const maxRepeat = Number(rule.params?.maxRepeat ?? 2);
    const openers = sentences.map((s) => s.toLowerCase().split(/\s+/).slice(0, 2).join(" "));
    const counts = new Map<string, number>();
    for (const o of openers) counts.set(o, (counts.get(o) ?? 0) + 1);
    const worst = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
    if (!worst || worst[1] <= maxRepeat) return pass("Sentence openings vary.");
    return fail(`${worst[1]} sentences open with ${quote(worst[0])}.`, worst[1], sentences.find((s) => s.toLowerCase().startsWith(worst[0]))?.slice(0, 240));
  },

  stock_phrases(text, sentences) {
    const found = LISTS.stock.filter((p) => countPhrase(text, p) > 0);
    if (!found.length) return pass("None of the stock phrases appear.");
    const first = found[0]!;
    return fail(
      `${found.length} stock phrase${found.length === 1 ? "" : "s"} found: ${found.slice(0, 5).map(quote).join(", ")}.`,
      found.length,
      sentenceAt(sentences, first)
    );
  },

  filler(text, sentences) {
    const found = LISTS.filler.filter((p) => countPhrase(text, p) > 0);
    if (!found.length) return pass("No filler words.");
    return fail(`${found.length} filler word${found.length === 1 ? "" : "s"} (${found.slice(0, 5).join(", ")}).`, found.length, sentenceAt(sentences, found[0]!));
  },

  superlatives(text, sentences) {
    const found = LISTS.superlatives.filter((p) => countPhrase(text, p) > 0);
    if (!found.length) return pass("No superlatives about yourself.");
    return fail(`${found.length} superlative${found.length === 1 ? "" : "s"} (${found.slice(0, 3).map(quote).join(", ")}).`, found.length, sentenceAt(sentences, found[0]!));
  },

  motive(text, sentences) {
    const hit = LISTS.motive.find((p) => countPhrase(text, p) > 0);
    if (hit) return pass(`A stated reason was found: ${quote(sentenceAt(sentences, hit) ?? hit)}`, 1);
    return fail("No sentence states why you chose this field.", 0);
  },

  programme_refs(text, sentences, rule) {
    const min = Number(rule.params?.min ?? 1);
    const hits: string[] = [];
    const stop = /^(The|A|An|My|Your|Our|This|That|Its|His|Her|Their|In|At|To|Of|And|But|For)$/;
    for (const keyword of LISTS.programme) {
      const k = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const occurrences = new RegExp(`\\b${k}\\b`, "gi");
      for (const m of Array.from(text.matchAll(occurrences))) {
        // A name, not a generic reference: the word in front must be capitalised.
        const before = text.slice(0, m.index).trimEnd();
        const previous = (before.match(/([\w'\u2019-]+)$/) ?? [])[1] ?? "";
        const capital = previous.length > 0 && previous.charCodeAt(0) >= 65 && previous.charCodeAt(0) <= 90;
        if (capital && !stop.test(previous)) hits.push(`${previous} ${m[0]}`);
      }
      if (keyword === "professor") {
        for (const m of Array.from(text.matchAll(/\b(?:Professor|Dr\.?)\s+[A-Z][\w'\u2019-]+/g))) hits.push(m[0]);
      }
    }
    const unique = Array.from(new Set(hits));
    if (unique.length >= min)
      return pass(`The statement names ${unique.length} specific part${unique.length === 1 ? "" : "s"} of the programme (${unique.slice(0, 4).join(", ")}).`, unique.length);
    return fail(
      "The statement never names the programme, a faculty member or a course by name. \u201cYour programme\u201d does not count.",
      unique.length,
      sentences.find((s) => /program|programme|course|university|college|department|faculty/i.test(s))?.slice(0, 200)
    );
  },

  bare_claims(text, _sentences) {
    const hits: string[] = [];
    for (const adjective of LISTS.bareClaimAdjectives) {
      const re = new RegExp(`\\b(?:i am|i was|i have always been|i consider myself|i pride myself on being)\\b[^.]{0,60}\\b${adjective.replace(/[-]/g, "[- ]")}\\b`, "gi");
      const m = text.match(re);
      if (m) hits.push(...m);
    }
    if (!hits.length) return pass("No unsupported claims about your own character were found.");
    return fail(`${hits.length} claim${hits.length === 1 ? "" : "s"} about yourself with no example beside ${hits.length === 1 ? "it" : "them"} (${quote(hits[0]!.slice(0, 70))}).`, hits.length, hits[0]!.slice(0, 240));
  },

  generic_profession(text, sentences) {
    const hit = LISTS.genericProfession.find((p) => new RegExp(`(^|\\. )${p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i").test(text));
    if (!hit) return pass("No sentence explains the profession back to the reader.");
    return fail(`A sentence generalises about the field: ${quote(sentenceAt(sentences, hit) ?? hit)}`, 1, sentenceAt(sentences, hit));
  },

  opening_scene(_text, sentences) {
    if (sentences.length < 2) return { status: "not_checked", detail: "Too short to judge the opening.", why: "There was not enough text." };
    const opening = sentences.slice(0, 2).join(" ");
    const hasDigit = /\d/.test(opening);
    const hasQuote = /["\u201c]/.test(opening);
    const properNoun = opening
      .split(/\s+/)
      .slice(1)
      .some((w) => /^[A-Z][a-z]{2,}/.test(w.replace(/[^A-Za-z]/g, "")) && !COMMON_CAPITALS.has(w.replace(/[^A-Za-z]/g, "")));
    const detail = `The first two sentences are: ${quote(opening.slice(0, 160))}`;
    return hasDigit || hasQuote || properNoun ? pass(detail, 1) : fail(detail, 0, sentences[0]?.slice(0, 240));
  },

  closing_paragraph(_text, _s, rule, _limit) {
    const paras = splitParagraphs(_text);
    if (!paras.length) return { status: "not_checked", detail: "No paragraphs.", why: "There was no text." };
    const last = paras[paras.length - 1]!;
    const minWords = Number(rule.params?.minWords ?? 25);
    const n = words(last).length;
    const looksForward = /\b(will|hope|look forward|one day|continue|ultimately|in the end|what i have learned|i am ready|i want to)\b/i.test(last);
    if (n >= minWords && looksForward) return pass(`The last paragraph runs ${n} words and looks forward.`, n);
    return fail(
      n < minWords
        ? `The last paragraph is ${n} words, which is a closing line rather than a closing paragraph.`
        : `The last paragraph (${n} words) does not point forward.`,
      n,
      last.slice(0, 240)
    );
  },

  paragraph_count(text, _s, rule) {
    const paras = splitParagraphs(text);
    const min = Number(rule.params?.min ?? 4);
    const max = Number(rule.params?.max ?? 8);
    const n = paras.length;
    const detail = `${n} paragraph${n === 1 ? "" : "s"}.`;
    return n >= min && n <= max ? pass(detail, n) : fail(detail, n, paras[Math.max(0, n - 1)]?.slice(0, 200));
  },

  transitions(text) {
    const hits = LISTS.transitions.reduce((sum, t) => sum + countPhrase(text, t), 0);
    const min = 3;
    const detail = `${hits} connective${hits === 1 ? "" : "s"} between ideas (${LISTS.transitions.filter((t) => countPhrase(text, t) > 0).slice(0, 4).join(", ") || "none"}).`;
    return hits >= min ? pass(detail, hits) : fail(detail, hits);
  },
};

export function runChecks(
  text: string,
  limit?: { value: number; unit: "words" | "characters" }
): { groups: Group[]; passed: number; failed: number; notChecked: number; total: number } {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  const sentences = splitSentences(clean);

  const findings: Finding[] = RULES.map((rule) => {
    const runner = RUNNERS[rule.kind];
    if (!runner) {
      return {
        ruleId: rule.id, group: rule.group, label: rule.label, status: "not_checked",
        detail: "This check is not implemented.",
        why: `The rubric names a check the engine does not have ("${rule.kind}").`,
        basis: rule.basis,
      };
    }
    const outcome = runner(clean, sentences, rule, limit);
    return {
      ruleId: rule.id,
      group: rule.group,
      label: rule.label,
      status: outcome.status,
      detail: outcome.detail,
      sentence: outcome.sentence,
      count: outcome.count,
      basis: rule.basis,
      todo: outcome.status === "fail" ? rule.todo : undefined,
      why: outcome.why,
    };
  });

  const order: GroupId[] = ["requirements", "mechanics", "language", "content", "structure"];
  const groups: Group[] = order.map((id) => ({
    id,
    label: "",
    hint: "",
    findings: findings.filter((f) => f.group === id),
  }));

  return {
    groups,
    passed: findings.filter((f) => f.status === "pass").length,
    failed: findings.filter((f) => f.status === "fail").length,
    notChecked: findings.filter((f) => f.status === "not_checked").length,
    total: findings.length,
  };
}

export { RUBRIC_VERSION };
