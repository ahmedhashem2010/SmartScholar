/**
 * The optional model layer.
 *
 * WHY IT IS SEPARATE FROM THE RULES: the rules answer questions with one
 * correct answer (is there a date on this role?). A model answers questions
 * with judgement (is this bullet strong?). Mixing them would let a model's
 * opinion move a number the user is told is measured, so the model only ever
 * writes notes that sit beside the score.
 *
 * PRIVACY: the CV is redacted before it leaves the server. Emails, phone
 * numbers, links and the name line are removed, because a provider that keeps
 * prompts keeps them. The rules already read those fields locally, so nothing
 * is lost from the audit.
 *
 * FAILURE: every path returns. No key, a timeout, a rate limit, a malformed
 * answer — the audit still renders, with the model's section absent.
 */

import type { AiNote, AiState, Area, CvFacts } from "./types";
import { EMAIL, LINK, PHONE } from "./parse";

const DEFAULT_MODEL = "deepseek/deepseek-r1-0528:free";
const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const TIMEOUT_MS = 25_000;
const MAX_CHARS = 9_000;

export function aiModel(): string {
  return (process.env.CV_AUDIT_AI_MODEL || DEFAULT_MODEL).trim();
}

export function aiKey(): string {
  return (process.env.OPENROUTER_API_KEY || "").trim();
}

/** Off unless a key is present and the feature was not explicitly disabled. */
export function aiEnabled(): boolean {
  if ((process.env.CV_AUDIT_AI_ENABLED || "").trim().toLowerCase() === "false") return false;
  return aiKey().length > 0;
}

/**
 * Remove what should not leave the server: the email, the phone number, every
 * link, and the name line. The rest of the text is what the model needs to
 * judge how the bullets read.
 */
export function redact(text: string, facts: CvFacts): string {
  let out = text.replace(new RegExp(EMAIL.source, "gi"), "[email]");
  out = out.replace(new RegExp(LINK.source, "gi"), "[link]");
  out = out.replace(new RegExp(PHONE.source, "g"), (match) =>
    match.replace(/\D/g, "").length >= 9 ? "[phone]" : match
  );
  if (facts.name) {
    const escaped = facts.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(escaped, "gi"), "[name]");
  }
  return out.length > MAX_CHARS ? `${out.slice(0, MAX_CHARS)}\n\n[CV truncated]` : out;
}

interface RawNote {
  area?: unknown;
  verdict?: unknown;
  title?: unknown;
  detail?: unknown;
}

const AREAS = new Set(["readability", "contact", "bullets", "fit", "evidence"]);

/** Accept only well-formed notes. A model that answers off-contract adds nothing. */
export function normaliseNotes(raw: unknown): AiNote[] {
  const list = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object" && Array.isArray((raw as { notes?: unknown }).notes)
      ? ((raw as { notes: unknown[] }).notes)
      : [];
  const notes: AiNote[] = [];
  for (const item of list) {
    const n = item as RawNote;
    const area = typeof n.area === "string" ? n.area : "";
    const verdict = n.verdict === "attention" || n.verdict === "stronger" ? n.verdict : "stronger";
    const title = typeof n.title === "string" ? n.title.trim() : "";
    const detail = typeof n.detail === "string" ? n.detail.trim() : "";
    if (!AREAS.has(area) || title.length < 8 || detail.length < 20) continue;
    notes.push({ area: area as AiNote["area"], verdict, title: title.slice(0, 90), detail: detail.slice(0, 320) });
  }
  return notes.slice(0, 4);
}

export function buildPrompt(text: string, facts: CvFacts, target: string | undefined, areas: Area[]): string {
  const mechanical = areas
    .flatMap((a) => a.checks.map((c) => `- ${c.label}: ${c.verdict.replace("_", " ")}`))
    .join("\n");

  return `You are reading a CV for a student in the Middle East. A rules engine has already checked the mechanical facts and scored them. Your job is ONLY the part the rules cannot do: how the writing reads, whether a project is substantial or thin, and whether the tone is credible.

Hard rules:
- Judge only the text below. Never invent an achievement, a number, an employer or a school.
- Do not repeat the mechanical findings. They are listed so you do not duplicate them.
- Quote or closely paraphrase the line you mean. A note that could be pasted under any other CV is a failure.
- Do not comment on the person's worth, their chances of being hired, or their background.
- Write in English, plainly, to the student. No praise sandwich, no motivational filler.
- Give at most 4 notes. Fewer is better. If the CV is fine, return an empty list.

${target ? `The role they are targeting:\n${target.slice(0, 800)}\n` : ""}
What the rules already found (do not repeat these):
${mechanical}

Return ONLY JSON:
{"notes":[{"area":"readability|contact|bullets|fit|evidence","verdict":"stronger|attention","title":"<under 12 words>","detail":"<2 sentences, quoting the CV>"}]}

CV:
${text}`;
}

export async function judgeWithModel(input: {
  facts: CvFacts;
  text: string;
  target?: string;
  areas: Area[];
}): Promise<AiState> {
  if (!aiEnabled()) return { status: "off", notes: [] };

  const model = aiModel();
  try {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${aiKey()}`,
        "HTTP-Referer": "https://smartscholar.org",
        "X-Title": "SmartScholar CV audit",
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 900,
        response_format: { type: "json_object" },
        messages: [
          { role: "user", content: buildPrompt(redact(input.text, input.facts), input.facts, input.target, input.areas) },
        ],
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    if (!res.ok) {
      return { status: "failed", model, notes: [], error: `HTTP ${res.status}` };
    }

    const body = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = body.choices?.[0]?.message?.content ?? "";
    const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    let parsed: unknown = null;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf("{");
      const end = cleaned.lastIndexOf("}");
      parsed = start !== -1 && end > start ? JSON.parse(cleaned.slice(start, end + 1)) : null;
    }

    return { status: "ok", model, notes: normaliseNotes(parsed) };
  } catch (err) {
    return {
      status: "failed",
      model,
      notes: [],
      error: err instanceof Error ? err.name : "unknown",
    };
  }
}
