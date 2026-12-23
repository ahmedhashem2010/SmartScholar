/**
 * The audit entry point: read the text, run the rules, then — only if a key is
 * configured — ask a model for the judgement the rules cannot make.
 *
 * The model never changes the score. It writes notes that sit beside the rules'
 * findings, so a missing key, a rate limit or a bad answer costs the page its
 * commentary and nothing else.
 */

import { parseCv } from "./parse";
import { runRules, topChanges, TOTAL_POINTS, type AuditOptions } from "./rules";
import { judgeWithModel } from "./ai";
import type { AuditResult, ReadSummary } from "./types";

export type { AuditResult, Check, Area, Change, AiNote, Verdict, AreaId } from "./types";
export { AREA_META, TOTAL_POINTS } from "./rules";
export { parseCv } from "./parse";

export interface AuditInput extends AuditOptions {
  /** Skip the model even when a key is configured. Used by the tests. */
  skipAi?: boolean;
}

function readSummary(facts: ReturnType<typeof parseCv>, notes: string[]): ReadSummary {
  return {
    name: Boolean(facts.name),
    email: Boolean(facts.email),
    phone: Boolean(facts.phone),
    location: Boolean(facts.location),
    experience: facts.experience.length,
    projects: facts.projects.length,
    education: facts.education.filter((l) => l.trim()).length,
    skills: facts.skills.length,
    links: facts.links.length,
    notes,
  };
}

export async function auditCv(text: string, input: AuditInput = {}): Promise<AuditResult> {
  const clean = text.replace(/\r\n?/g, "\n").trim();
  const facts = parseCv(clean);
  const { areas, score, available, counts } = runRules(facts, clean, { target: input.target });

  const notes: string[] = [];
  if (facts.words < 60) {
    notes.push("Almost no text could be read from this file. The checks below ran on what was there, which is very little.");
  }
  if (facts.experience.length === 0) {
    notes.push("No experience entries could be read. If the CV has an experience section, its entries are not in a shape this audit can read — one line per role, with the organisation and the dates, is what it looks for.");
  }
  if (facts.links.length === 0) {
    notes.push("No link was found. If your contact details sit in a header or a text box, some readers skip them — put them in the main body.");
  }

  const parseStatus = facts.words < 60 ? "no_text" : facts.experience.length === 0 && facts.bullets.length === 0 ? "partial" : "ok";

  const ai = input.skipAi
    ? { status: "off" as const, notes: [] }
    : await judgeWithModel({ facts, text: clean, target: input.target, areas });

  return {
    score,
    available,
    total: TOTAL_POINTS,
    areas,
    facts,
    read: readSummary(facts, notes),
    counts,
    topChanges: topChanges(areas),
    ai,
    parse: {
      status: parseStatus,
      note:
        parseStatus === "no_text"
          ? "This file produced almost no readable text. The audit ran on what little there was, so treat the score as a floor, not a measure."
          : parseStatus === "partial"
            ? "No experience or bullet points could be read. Sections that could not be read were left out of the score rather than scored zero."
            : undefined,
    },
    text: clean,
  };
}
