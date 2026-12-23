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
  const clean = line.trim().replace(/[:\s]+$/, "").toLowerCase();
  if (!clean || clean.length > 42) return null;
  for (const key of Object.keys(HEADINGS) as SectionKey[]) {
    if (HEADINGS[key].includes(clean)) return key;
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
    /((?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2}|(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2})\s*(?:–|-|—|to|until|through|حتى)\s*((?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2}|(?:0?[1-9]|1[0-2])\/(?:19|20)\d{2}|present|current|now|ongoing|الآن|حتى الآن)/i;
  const hit = range.exec(text);
  if (hit) return hit[0].trim();

  const single = /((?:[A-Za-z]{3,9}\.?\s+)?(?:19|20)\d{2})\s*$/.exec(text);
  if (single) return single[1].trim();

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
    const name = named[1].toLowerCase();
    return MONTHS.some((m) => m.startsWith(name.slice(0, 3)));
  }
  return false;
}

/** Start year of a date range, for the newest-first check. */
export function startYear(raw: string): number | null {
  const hit = /(?:19|20)\d{2}/.exec(raw);
  return hit ? Number(hit[0]) : null;
}

function parseEntries(lines: string[]): ExperienceEntry[] {
  const entries: ExperienceEntry[] = [];
  let current: ExperienceEntry | null = null;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;

    if (isBullet(line)) {
      if (current) current.bullets.push(bulletText(line));
      continue;
    }

    const date = trailingDate(line);
    const parts = line.split(/\s*[|•]\s*/).map((p) => p.trim()).filter(Boolean);
    const headerLike = parts.length >= 2 || Boolean(date);

    if (headerLike) {
      const label = parts[0] ?? line;
      const org = parts.length >= 2 ? parts[1] : null;
      current = { label, org, dateRaw: date, bullets: [], line };
      entries.push(current);
    }
  }
  return entries;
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
  for (const line of firstLines(lines, 10)) {
    const t = line.trim();
    if (/@|\d{3}/.test(t)) continue;
    if (sectionKey(t)) continue;
    // "Cairo, Egypt" / "Damanhour, Beheira" — a comma between two word groups.
    const m = /^([A-Za-z\u0600-\u06FF'’ .-]{2,30}),\s*([A-Za-z\u0600-\u06FF'’ .-]{2,30})$/.exec(t);
    if (m && m[1].trim().split(/\s+/).length <= 3) return t;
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
  const experience = parseEntries(buckets.experience);
  const projects = parseEntries(buckets.projects);
  const bullets = lines.filter(isBullet).map(bulletText);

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
    sections,
    words: wordCount(normalised),
  };
}
