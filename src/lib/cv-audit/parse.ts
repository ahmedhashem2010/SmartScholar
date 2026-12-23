/**
 * Turns the plain text of a CV into the facts the rules need.
 *
 * Nothing here judges anything — it only says what it could read. Every
 * function returns a value or `null`, never a guess: a rule that needs a fact
 * this module could not find is expected to report "could not check" rather
 * than invent one.
 *
 * The section vocabulary covers English and Arabic headings, because most of
 * this site's users write one or the other and a CV with Arabic headings must
 * not read as an empty document.
 */

import type { CvFacts, ExperienceEntry } from "./types";

type SectionKey =
  | "summary"
  | "experience"
  | "projects"
  | "education"
  | "skills"
  | "certifications";

/** Heading spellings we accept, per section. Compared case-insensitively. */
const HEADINGS: Record<SectionKey, string[]> = {
  summary: [
    "summary", "profile", "about", "about me", "objective", "professional summary",
    "personal statement", "الملخص", "ملخص", "نبذة", "نبذة عني", "الهدف الوظيفي", "هدف",
  ],
  experience: [
    "experience", "work experience", "employment", "employment history", "work history",
    "professional experience", "الخبرة", "الخبرات", "الخبرة العملية", "خبرات العمل", "خبرة",
  ],
  projects: [
    "projects", "project", "personal projects", "selected projects", "side projects",
    "المشاريع", "مشاريع", "مشاريع شخصية",
  ],
  education: [
    "education", "academic background", "qualifications", "التعليم", "المؤهل الدراسي",
    "الدراسة", "المؤهلات العلمية",
  ],
  skills: [
    "skills", "technical skills", "tools", "skills & tools", "technologies", "core skills",
    "المهارات", "المهارات التقنية", "مهارات", "الأدوات",
  ],
  certifications: [
    "certifications", "certificates", "courses", "awards", "honors", "training",
    "الشهادات", "الدورات", "الجوائز", "التدريب",
  ],
};

const BULLET = /^\s*[-•*‣▪●·–]\s+/;
const MONTHS = [
  "january", "february", "march", "april", "may", "june", "july",
  "august", "september", "october", "november", "december",
];

export const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
export const PHONE = /(?:\+?\d[\d\s().-]{7,}\d)/;
export const LINK = /\b(?:https?:\/\/|www\.)[^\s<>()]+|\b(?:github|linkedin|gitlab|kaggle|behance|dribbble|bitbucket)\.com\/[^\s<>()]+/gi;

export function isBullet(line: string): boolean {
  return BULLET.test(line);
}

export function bulletText(line: string): string {
  return line.replace(BULLET, "").trim();
}

export function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

function sectionKey(line: string): SectionKey | null {
  const raw = line.trim().replace(/[:\s]+$/, "");
  if (!raw || raw.length > 60) return null;
  const clean = raw.toLowerCase();
  // Some exporters letter-space headings ("S U M M A RY"), which breaks a
  // plain string match. Comparing with spaces removed catches both spellings.
  const collapsed = clean.replace(/\s+/g, "");
  for (const key of Object.keys(HEADINGS) as SectionKey[]) {
    for (const name of HEADINGS[key]) {
      if (clean === name) return key;
      if (name.length >= 5 && collapsed === name.replace(/\s+/g, "")) return key;
    }
  }
  return null;
}

/**
 * A date as it appears at the end of an entry line: "Jan 2024 – Present",
 * "2022-2023", "09/2023". Returns the raw string, or "" when there is none.
 */
export function trailingDate(line: string): string {
  const text = line.trim();
  const range =
    /((?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2}|(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}|[A-Za-z]{3,9}\.?(?=\s*(?:–|-|—)))\s*(?:–|-|—|to|until|through|حتى)\s*((?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2}|(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}|present|current|now|ongoing|الآن|حتى الآن)/i;
  const hit = range.exec(text);
  if (hit) return hit[0].trim();

  const single = /((?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2})\s*$/.exec(text);
  if (single) return (single[1] ?? "").trim();

  const present = /\b(present|current|ongoing|now)\b/i.exec(text);
  if (present) return present[0];
  return "";
}

/** True when the string holds a year or a "present"-style marker. */
export function looksDated(raw: string): boolean {
  return /(?:19|20)\d{2}/.test(raw) || /\b(present|current|ongoing|now)\b/i.test(raw);
}

/**
 * Month-level dates: "Jan 2024", "January 2024", "09/2023", "2023-09".
 * A bare year is year-level, which is what the granularity check looks at.
 */
export function isMonthLevel(raw: string): boolean {
  const first = raw.split(/–|-|—|\bto\b|\buntil\b|\bthrough\b/i)[0]?.trim() ?? "";
  if (/^(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}$/.test(first)) return true;
  if (/^(?:19|20)\d{2}-(?:0[1-9]|1[0-2])$/.test(first)) return true;
  const named = /^([A-Za-z]{3,9})\.?\s+((?:19|20)\d{2})$/.exec(first);
  if (named) {
    const name = (named[1] ?? "").toLowerCase();
    return MONTHS.some((m) => m.startsWith(name.slice(0, 3)));
  }
  return false;
}

/** Start year of a date range, for the newest-first check. */
export function startYear(raw: string): number | null {
  const hit = /(?:19|20)\d{2}/.exec(raw);
  return hit ? Number(hit[0]) : null;
}

/** True when a line is nothing but a date (plus a location suffix). */
function isDateOnly(line: string): boolean {
  const text = line.trim();
  const date = trailingDate(text);
  if (!date) return false;
  const rest = text.replace(date, "").replace(/[·•|,–—-]|remote|on-?site|hybrid/gi, "").trim();
  return rest.length <= 12;
}

/**
 * A line starts a new entry when it names the role and the organisation:
 * "Role | Org", "Role — Org", or a short line followed by a date line.
 */
function headerParts(line: string): { label: string; org: string | null } | null {
  const text = line.trim();
  const pipe = text.split(/\s*[|•]\s*/).map((p) => p.trim()).filter(Boolean);
  if (pipe.length >= 2 && pipe[0]!.length <= 90) {
    return { label: pipe[0]!, org: pipe[1] ?? null };
  }
  const dash = /^(.{2,90}?)\s+(?:—|–|-)\s+(.{2,90})$/.exec(text);
  if (dash) return { label: dash[1]!.trim(), org: dash[2]!.trim() };
  return null;
}

function parseEntries(lines: string[]): ExperienceEntry[] {
  const entries: ExperienceEntry[] = [];
  let current: ExperienceEntry | null = null;
  const trimmed = lines.map((l) => l.trim());

  for (let i = 0; i < trimmed.length; i += 1) {
    const line = trimmed[i]!;
    if (!line) continue;

    if (isBullet(line)) {
      if (current) current.bullets.push(bulletText(line));
      continue;
    }

    const date = trailingDate(line);
    const header = headerParts(line);

    // A date on its own line belongs to the entry above it — a common export
    // shape where the dates sit in a second column.
    if (isDateOnly(line) && current) {
      current.dateRaw = date;
      continue;
    }

    const next = trimmed.slice(i + 1).find((l) => l) ?? "";
    const followedByDate = isDateOnly(next);
    const looksLikeHeader = Boolean(header) || (date && line.length <= 120) || (followedByDate && line.length <= 90 && !/[.!?]$/.test(line));

    if (looksLikeHeader) {
      const label = header?.label ?? line.replace(date, "").replace(/[·•|,–—-]+\s*$/, "").trim();
      const entry: ExperienceEntry = { label, org: header?.org ?? null, dateRaw: date, bullets: [], line };
      current = entry;
      entries.push(entry);
      continue;
    }

    // Paragraph-style entries: a CV exported without bullet glyphs still has
    // one achievement per line, and those lines are what the evidence checks
    // need to read. PDF text extraction wraps long lines, so a fragment that
    // starts lowercase is glued back onto the line it came from — otherwise one
    // achievement reads as three and every line-level check is wrong.
    if (current) {
      const prev = current.bullets[current.bullets.length - 1];
      const wrapped =
        prev !== undefined &&
        (/^[a-z(]/.test(line) || (prev.length >= 70 && !/[.!?:;]$/.test(prev)));
      if (wrapped && prev !== undefined) {
        current.bullets[current.bullets.length - 1] = `${prev} ${line}`.replace(/\s+/g, " ");
      } else {
        current.bullets.push(line);
      }
    } else {
      const entry: ExperienceEntry = { label: line.slice(0, 90), org: null, dateRaw: "", bullets: [], line };
      current = entry;
      entries.push(entry);
    }
  }

  return entries.filter((e) => e.label.length > 1);
}

function firstLines(lines: string[], count: number): string[] {
  return lines.filter((l) => l.trim()).slice(0, count);
}

function readName(lines: string[]): string | null {
  for (const line of firstLines(lines, 4)) {
    const t = line.trim();
    if (sectionKey(t)) continue;
    if (/[@\d]/.test(t)) continue;
    if (t.length > 48) continue;
    const words = t.split(/\s+/).filter(Boolean);
    if (words.length < 2 || words.length > 5) continue;
    // A line of capitalised words at the very top of a CV is the name banner.
    if (words.every((w) => /^[A-Za-z\u0600-\u06FF][A-Za-z\u0600-\u06FF'’.-]*$/.test(w))) return t;
  }
  return null;
}

function readLocation(lines: string[]): string | null {
  const PLACE = /([A-Za-z\u0600-\u06FF'’.-]{2,20}(?:\s+[A-Za-z\u0600-\u06FF'’.-]{2,20})?)\s*,\s*([A-Za-z\u0600-\u06FF'’.-]{2,20}(?:\s+[A-Za-z\u0600-\u06FF'’.-]{2,20})?)/;
  for (const line of firstLines(lines, 10)) {
    const t = line.trim();
    if (sectionKey(t)) continue;
    // Contact details often share one line, separated by a middot. Split it
    // first so a location is not lost because a phone number sat beside it.
    for (const part of t.split(/\s*[·•|]\s*/)) {
      const piece = part.trim();
      if (!piece || /@/.test(piece)) continue;
      const m = PLACE.exec(piece);
      if (m) return piece;
    }
  }
  return null;
}

function readLinks(text: string): string[] {
  const found = text.match(LINK) ?? [];
  const cleaned = found.map((l) => l.replace(/[.,;:]+$/, ""));
  return Array.from(new Set(cleaned));
}

export function parseCv(text: string): CvFacts {
  const normalised = text.replace(/\r\n?/g, "\n");
  const lines = normalised.split("\n");

  const buckets: Record<SectionKey, string[]> = {
    summary: [], experience: [], projects: [], education: [], skills: [], certifications: [],
  };
  const sections: string[] = [];
  let active: SectionKey | null = null;
  let preamble: string[] = [];

  for (const line of lines) {
    const key = sectionKey(line);
    if (key) {
      active = key;
      if (!sections.includes(key)) sections.push(key);
      continue;
    }
    if (active) buckets[active].push(line);
    else preamble.push(line);
  }

  const email = EMAIL.exec(normalised)?.[0] ?? null;
  // A phone number must look like one: at least 9 digits once separators go.
  const phoneHit = PHONE.exec(normalised.replace(EMAIL, " "))?.[0] ?? null;
  const phone = phoneHit && phoneHit.replace(/\D/g, "").length >= 9 ? phoneHit.trim() : null;

  const skills: string[] = [];
  for (const line of buckets.skills) {
    for (const part of line.split(/[,•|·]/)) {
      const s = part.replace(BULLET, "").trim();
      if (s && s.length <= 40) skills.push(s);
    }
  }

  const education = buckets.education.map((l) => l.trim()).filter(Boolean);
  const summary = buckets.summary.join(" ").replace(/\s+/g, " ").trim();
  const experience = parseEntries(buckets.experience);
  const projects = parseEntries(buckets.projects);
  const explicit = lines.filter(isBullet).map(bulletText);
  const entryLines = [...experience, ...projects].flatMap((e) => e.bullets);
  // A CV written as short lines rather than bullets is still readable, so the
  // evidence checks read those lines; `bulletStyle` keeps the difference
  // visible to the readability check.
  const bullets = explicit.length ? explicit : entryLines;

  return {
    name: readName(preamble.length ? preamble : lines),
    email,
    phone,
    location: readLocation(lines),
    links: readLinks(normalised),
    experience,
    projects,
    education,
    skills: Array.from(new Set(skills)),
    bullets,
    bulletStyle: explicit.length ? "bullets" : entryLines.length ? "paragraph" : "none",
    summary,
    sections,
    words: wordCount(normalised),
  };
}
