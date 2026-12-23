/**
 * The reader's notes: an optional model pass over the statement.
 *
 * It never rewrites the essay, never grades it and never predicts an outcome.
 * It returns what a careful reader would say paragraph by paragraph, plus
 * sentence-level notes that quote the sentence and name the move that fixes it.
 *
 * The model is configured in `src/lib/ai-providers.ts`, the same place the rest
 * of the site configures one. With no key the whole layer reports itself
 * unavailable and the page runs on the rules alone.
 */

import { getModel, getProvider, getProviderKey, ProviderError, type ProviderName } from "@/lib/ai-providers";
import { CRITERIA } from "./rubric";

export interface ParagraphNote {
  /** 1-based paragraph number, in reading order. */
  index: number;
  /** What this paragraph is doing, in one line. */
  does: string;
  /** Whether it earns its place. False when it is doing nothing the essay needs. */
  earns: boolean;
  /** What is missing from it, if anything. */
  missing?: string;
}

export interface SentenceNote {
  /** The student's own sentence, quoted exactly. */
  sentence: string;
  /** What is wrong with it. */
  problem: string;
  /** The structural move that fixes it. Never replacement prose. */
  fix: string;
  /** Rubric criterion id this note serves. */
  criterion: string;
}

export interface Priority {
  order: number;
  change: string;
  criterion: string;
  why: string;
}

/**
 * A provider that needs no key at all. It is the last link in the chain, so a
 * real key always wins, and it exists because a deployment can have no usable
 * key and still owe the student a reader.
 */
export type KeylessProvider = "pollinations";
export type ReaderProvider = ProviderName | KeylessProvider;

export interface ReaderNotes {
  available: true;
  paragraphs: ParagraphNote[];
  notes: SentenceNote[];
  priorities: Priority[];
  provider: ReaderProvider;
  model: string;
}

export interface ReaderNotesUnavailable {
  available: false;
  /** One line for the page. Plain, short, no provider internals. */
  reason: string;
  /** What was tried, for logs and for the status route. Never rendered. */
  detail?: string;
}

export type ReaderNotesResult = ReaderNotes | ReaderNotesUnavailable;

const CRITERION_IDS = CRITERIA.map((c) => c.id);

/**
 * The order providers are tried in. Every one that holds a key is attempted
 * before the reader reports failure, because a gateway can stop answering JSON
 * (AgentRouter now returns a WAF page to anything that is not a browser) while
 * another key sits unused in the same environment.
 */
export const PROVIDER_ORDER: ReaderProvider[] = ["groq", "gemini", "agentrouter", "pollinations"];

/** Which providers have a key present. Booleans only: never the values. */
export function providerKeyPresence(): Record<ReaderProvider, boolean> {
  return {
    groq: Boolean(getProviderKey("groq")),
    gemini: Boolean(getProviderKey("gemini")),
    agentrouter: Boolean(getProviderKey("agentrouter")),
    // No key by design, so it is always available to try.
    pollinations: true,
  };
}

/** One tiny call per provider, to see which ones answer with JSON. */
export async function probeProviders(): Promise<Record<ReaderProvider, "no-key" | "json" | "non-json">> {
  const out = {} as Record<ReaderProvider, "no-key" | "json" | "non-json">;
  for (const provider of PROVIDER_ORDER) {
    if (provider !== "pollinations" && !getProviderKey(provider as ProviderName)) {
      out[provider] = "no-key";
      continue;
    }
    try {
      await callModel("Reply with JSON.", 'Return {"ok":true}.', provider, 16);
      out[provider] = "json";
    } catch {
      out[provider] = "non-json";
    }
  }
  return out;
}

/** The rubric, written for a model: id, name, and what it is about. */
function rubricForPrompt(): string {
  return CRITERIA.map((c) => `- ${c.id} (${c.name}): ${c.about}`).join("\n");
}

export function buildSystemPrompt(): string {
  return [
    "You are an experienced admissions-writing tutor reading one student's personal statement.",
    "",
    "You do not rewrite the essay. You do not grade it, score it, or say whether it is good. You do not predict whether the student will be admitted. You give the notes a demanding, fair reader would give a draft, and the student does the writing.",
    "",
    "Your notes must be specific to this statement. A note that could be pasted under any other essay is a failure: \"add more detail\", \"be more specific\", \"show don't tell\", \"make it flow\" are all banned. Name the sentence, then name the thing to do to it.",
    "",
    "For every note:",
    "- Quote the sentence exactly as it appears in the statement. Copy it, do not paraphrase it, do not fix its punctuation in the quote.",
    "- Say what the sentence is failing to do, in one or two sentences. Concrete nouns, not adjectives about the writing.",
    "- Say the structural move that fixes it: what to put where, what to cut, what to unpack, what order to tell it in. Describe the move; do not write the replacement. You may quote at most three consecutive words of your own suggested wording.",
    "",
    "For every paragraph:",
    "- Say what the paragraph is doing for the essay, in one line.",
    "- Say whether it earns its place (true) or is filler that could be cut (false).",
    "- If something is missing, name it.",
    "",
    "Then choose the highest-value changes, at most four, ordered by how much they would improve the draft. Each one must serve one of the rubric criteria below and say why in one line.",
    "",
    "Rubric criteria you may cite, by id:",
    rubricForPrompt(),
    "",
    "Answer with JSON only, in exactly this shape, and nothing else:",
    '{"paragraphs":[{"index":1,"does":"...","earns":true,"missing":"..."}],',
    ' "notes":[{"sentence":"...","problem":"...","fix":"...","criterion":"C2_specificity_evidence"}],',
    ' "priorities":[{"order":1,"change":"...","criterion":"C2_specificity_evidence","why":"..."}]}',
    "",
    "Rules for the JSON: `index` counts paragraphs from 1. `earns` is true or false. `missing` may be omitted. `criterion` must be one of the ids listed above, exactly. `notes` holds at most eight entries, `priorities` at most four.",
  ].join("\n");
}

export function buildUserPrompt(statement: string, context: { limit?: { value: number; unit: "words" | "characters" }; programme?: string }): string {
  const lines = ["Here is the statement.", "", "<statement>", statement.trim(), "</statement>", ""];
  if (context.limit) lines.push(`The application allows ${context.limit.value} ${context.limit.unit}.`);
  if (context.programme) lines.push(`The programme it is for: ${context.programme}.`);
  lines.push("", "Return the JSON.");
  return lines.join("\n");
}

/** One call to the configured provider. Throws ProviderError. */
async function callModel(system: string, user: string, provider: ReaderProvider, maxTokens = 3000, corrective = false): Promise<unknown> {
  const keyless = provider === "pollinations";
  const key = keyless ? "keyless" : getProviderKey(provider as ProviderName);
  if (!key) throw new ProviderError("config", provider as ProviderName, "no key");
  const model = keyless ? "openai" : getModel(provider as ProviderName);

  const url =
    provider === "pollinations"
      ? "https://text.pollinations.ai/openai"
      : provider === "gemini"
      ? `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
      : provider === "agentrouter"
        ? "https://agentrouter.org/v1/chat/completions"
        : "https://api.groq.com/openai/v1/chat/completions";

  const headers: Record<string, string> = { "content-type": "application/json" };
  if (provider === "gemini") headers["x-goog-api-key"] = key;
  else if (!keyless) headers.authorization = `Bearer ${key}`;

  // A weaker model occasionally quotes a phrase inside a string without
  // escaping it, which is not JSON. Ask once more, plainly, before giving up.
  const ask = corrective
    ? `${user}\n\nYour previous reply was not valid JSON. Return JSON only. Escape every double quote inside a string as \\" and do not use quotation marks for emphasis.`
    : user;

  const body =
    provider === "gemini"
      ? {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: ask }] }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: maxTokens },
        }
      : {
          model,
          messages: [
            { role: "system", content: system },
            { role: "user", content: ask },
          ],
          response_format: { type: "json_object" },
          temperature: 0.4,
          max_tokens: maxTokens,
        };

  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  const raw = await res.text();
  const looksJson = raw.trimStart().startsWith("{");
  // 402 is a quota or a free-tier meter, which is capacity, not a bad request.
  if (res.status === 429 || res.status === 402) throw new ProviderError("capacity", provider as ProviderName, raw.slice(0, 300));
  if (res.status >= 500) throw new ProviderError("upstream", provider as ProviderName, raw.slice(0, 300));
  if (!res.ok) throw new ProviderError("config", provider as ProviderName, raw.slice(0, 300));
  // A 200 that is not JSON is a page, not an answer: a proxy, a challenge or a
  // block. Say which provider and which status, so it can be fixed rather than
  // guessed at.
  if (!looksJson) {
    const where = res.url && res.url !== url ? ` from ${res.url}` : "";
    const head = raw.replace(/\s+/g, " ").trim().slice(0, 120);
    throw new ProviderError(
      "upstream",
      provider as ProviderName,
      `${provider} answered ${res.status} ${res.headers.get("content-type") ?? "with an unknown type"}${where}, not JSON: ${head}`
    );
  }

  const parsed = JSON.parse(raw) as Record<string, unknown>;
  const text =
    provider === "gemini"
      ? (((parsed.candidates as { content?: { parts?: { text?: string }[] } }[] | undefined)?.[0]?.content?.parts ?? [])
          .map((p) => p.text ?? "")
          .join(""))
      : ((parsed.choices as { message?: { content?: string } }[] | undefined)?.[0]?.message?.content ?? "");

  try {
    return JSON.parse(text);
  } catch {
    if (!corrective) return callModel(system, user, provider, maxTokens, true);
    throw new ProviderError("malformed", provider as ProviderName, text.slice(0, 300));
  }
}

function str(value: unknown, max = 600): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/**
 * Keeps only what can be rendered honestly: notes that quote a sentence the
 * statement actually contains, criteria that exist in the rubric, and no more
 * than the caps. A model that invents a quote loses that note.
 */
export function validateNotes(raw: unknown, statement: string, provider: ReaderProvider, model: string): ReaderNotes {
  const flat = statement.replace(/\s+/g, " ").trim();
  const obj = (raw ?? {}) as Record<string, unknown>;
  const paragraphs: ParagraphNote[] = [];
  const notes: SentenceNote[] = [];
  const priorities: Priority[] = [];

  for (const item of Array.isArray(obj.paragraphs) ? obj.paragraphs : []) {
    const p = item as Record<string, unknown>;
    const index = Number(p.index);
    const does = str(p.does, 300);
    if (!Number.isFinite(index) || index < 1 || !does) continue;
    paragraphs.push({
      index: Math.round(index),
      does,
      earns: p.earns !== false,
      missing: str(p.missing, 300) || undefined,
    });
  }

  for (const item of Array.isArray(obj.notes) ? obj.notes : []) {
    const n = item as Record<string, unknown>;
    const sentence = str(n.sentence, 400);
    const problem = str(n.problem, 400);
    const fix = str(n.fix, 400);
    const criterion = str(n.criterion, 60);
    if (!sentence || !problem || !fix) continue;
    // The quote has to be the student's own words, or the note cannot be shown
    // pointing at anything.
    if (!flat.includes(sentence.replace(/\s+/g, " ").trim())) continue;
    if (!CRITERION_IDS.includes(criterion)) continue;
    notes.push({ sentence, problem, fix, criterion });
    if (notes.length >= 8) break;
  }

  for (const item of Array.isArray(obj.priorities) ? obj.priorities : []) {
    const p = item as Record<string, unknown>;
    const change = str(p.change, 400);
    const criterion = str(p.criterion, 60);
    if (!change) continue;
    if (!CRITERION_IDS.includes(criterion)) continue;
    priorities.push({ order: priorities.length + 1, change, criterion, why: str(p.why, 300) });
    if (priorities.length >= 4) break;
  }

  return { available: true, paragraphs, notes, priorities, provider, model };
}

/**
 * Read the statement with the configured model. Never throws: a missing key, an
 * outage or unusable output comes back as `{available:false}` and the page says
 * so in one line.
 */
export async function readStatement(
  statement: string,
  context: { limit?: { value: number; unit: "words" | "characters" }; programme?: string } = {},
  options: { provider?: ReaderProvider } = {}
): Promise<ReaderNotesResult> {
  // `options.provider` exists so one deployment can be compared model against
  // model (`?reader=agentrouter`). It only selects the order providers are
  // tried in; it can never supply a key. The keyless provider is always last, so
  // a deployment with no usable key still gets a reader attempt.
  const system = buildSystemPrompt();
  const user = buildUserPrompt(statement, context);

  // The requested provider first, then every other provider that holds a key, in
  // a fixed order. A provider that answers with a page instead of JSON is a
  // provider failure, not a dead end.
  const order: ReaderProvider[] = [];
  for (const candidate of [options.provider, getProvider(), ...PROVIDER_ORDER] as (ReaderProvider | undefined)[]) {
    if (candidate && !order.includes(candidate)) order.push(candidate);
  }

  const attempts: string[] = [];
  let metered = false;
  let keyed = false;
  for (const provider of order) {
    if (provider !== "pollinations" && !getProviderKey(provider as ProviderName)) {
      attempts.push(`${provider}: no key`);
      continue;
    }
    keyed = true;
    try {
      const raw = await callModel(system, user, provider);
      return validateNotes(raw, statement, provider, getModel(provider as ProviderName));
    } catch (error) {
      if (error instanceof ProviderError && error.kind === "capacity") metered = true;
      attempts.push(`${provider}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // The page gets one short line. The provider internals stay in `detail`.
  const reason = !keyed
    ? "No model is configured on this site yet, so the notes cannot be written."
    : metered
      ? "The reader is busy right now. Try again in a minute."
      : "The reader could not be reached just now. The rule checks above still stand.";
  return { available: false, reason, detail: attempts.join("; ") };

}
