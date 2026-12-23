/**
 * The deterministic part of the CV audit.
 *
 * Every check here answers one question that can be answered by looking at the
 * text. When it cannot answer, it says so (`earned: null`) instead of awarding
 * zero — a rule that did not run has told you nothing about the CV, and scoring
 * it as a failure would be a lie the user cannot see.
 *
 * No model, no network, no clock: same input, same output, every time. That is
 * what makes it testable, and it is why the AI layer sits on top of this rather
 * than inside it.
 */

import {
  bulletText, isBullet, isMonthLevel, looksDated, startYear, wordCount,
} from "./parse";
import type {
  Area, AreaId, Change, Check, CvFacts, Verdict,
} from "./types";

export const AREA_META: Record<AreaId, { label: string; hint: string; max: number }> = {
  readability: {
    label: "Can software read your CV?",
    hint: "Text, sections, reading order, length, and layout",
    max: 20,
  },
  contact: {
    label: "Contact and links",
    hint: "Contact details and links to your work",
    max: 10,
  },
  bullets: {
    label: "Experience and project bullets",
    hint: "Clear contributions, context, and results",
    max: 25,
  },
  fit: {
    label: "Fit for your target role",
    hint: "Skills related to the role or description you paste",
    max: 20,
  },
  evidence: {
    label: "Projects and work evidence",
    hint: "Examples that show how you used your skills",
    max: 15,
  },
};

export const TOTAL_POINTS = 90;

const PAST_TENSE =
  /^(?:built|wrote|designed|led|ran|managed|created|developed|shipped|launched|improved|reduced|cut|saved|migrated|automated|analysed|analyzed|tested|fixed|debugged|deployed|maintained|organised|organized|coordinated|trained|taught|mentored|researched|measured|tracked|audited|cleaned|sorted|handled|served|prepared|reviewed|documented|refactored|integrated|configured|implemented|delivered|supported|tutored|translated|volunteered|presented|published|modelled|modeled|collected|verified|checked|counted|logged|recorded|reported|scheduled|booked|processed|updated|rebuilt|optimised|optimized|scaled|streamlined|generated|visualised|visualized|architected|prototyped|shipped|drove|grew|won|started|founded|joined|assisted|helped|worked|compared|ranked|evaluated|achieved|completed|participated|contributed|produced|conducted|performed|resolved|established|initiated|introduced|collaborated|negotiated|forecasted|forecast|annotated|raised|lowered|simplified|standardised|standardized|consolidated|mapped|extracted|parsed|scraped|benchmarked|tuned|provisioned|containerised|containerized|drafted|edited|advised|scored|graded|reached|accepted)\b/i;

const OUTCOME =
  /\b(so that|which|result(?:ed|ing)?|reduc(?:ed|ing)|cut|sav(?:ed|ing)|fix(?:ed|ing)|resolv(?:ed|ing)|caught|flag(?:ged|ging)|correct(?:ed|ing)|found|improv(?:ed|ing)|increas(?:ed|ing)|grew|grow(?:th)?|before|after|instead|then|led to|enabl(?:ed|ing)|allow(?:ed|ing)|now)\b/i;

const NUMBER =
  /(?:\d[\d,.]*\s*(?:%|percent|k\b|m\b|hours?|days?|weeks?|months?|years?|users?|students?|people|rows?|records?|tests?|cases?|orders?|clients?|customers?|files?|pages?|projects?|repos?|models?|datasets?|lines?|articles?|posts?|views?|subscribers?|members?|teams?|staff)|(?<![\w.])\d{2,}(?![\w.]))/i;

const PLACEHOLDER =
  /(\[ ?\]|\btbd\b|\btbc\b|lorem ipsum|insert (?:date|name|title)|to be (?:completed|confirmed)|xxx+)/i;

function verdictFor(earned: number, points: number): Verdict {
  if (points <= 0) return "not_checked";
  const share = earned / points;
  if (share >= 0.85) return "good";
  if (share >= 0.5) return "stronger";
  return "attention";
}

interface CheckInput {
  id: string;
  area: AreaId;
  label: string;
  points: number;
  /** 0..1 share of the points earned, or null when the check could not run. */
  share: number | null;
  found: string;
  todo?: string;
  why?: string;
  evidence?: string;
}

function check(input: CheckInput): Check {
  const { share, points } = input;
  if (share === null) {
    return {
      id: input.id, area: input.area, label: input.label, points,
      earned: null, verdict: "not_checked", found: input.found,
      why: input.why ?? "The CV did not contain enough to check this.",
      evidence: input.evidence,
    };
  }
  const earned = Math.round(points * Math.max(0, Math.min(1, share)));
  return {
    id: input.id, area: input.area, label: input.label, points, earned,
    verdict: verdictFor(earned, points), found: input.found,
    todo: input.todo, evidence: input.evidence,
  };
}

function share(count: number, total: number): number {
  return total <= 0 ? 0 : count / total;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

function shorten(text: string, max = 120): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/* ------------------------------------------------------------------ */
/* Readability                                                         */
/* ------------------------------------------------------------------ */

function readabilityChecks(facts: CvFacts, raw: string): Check[] {
  const out: Check[] = [];

  out.push(check({
    id: "r_text_layer",
    area: "readability",
    label: "Text a machine can read",
    points: 5,
    share: facts.words >= 60 ? 1 : null,
    found: facts.words >= 60
      ? `The file has a real text layer: ${facts.words} words were read as text, not as an image.`
      : `Only ${facts.words} words could be read. That is too little to judge the file.`,
    why: "Almost no text came out of the file, so there is nothing to check.",
    todo: "Export the CV from the app you wrote it in, rather than scanning or photographing it. A scanned page has no text layer, and automated readers see an empty page.",
  }));

  const headings = facts.sections.length;
  out.push(check({
    id: "r_headings",
    area: "readability",
    label: "Recognisable section headings",
    points: 4,
    share: headings >= 3 ? 1 : headings === 2 ? 0.6 : facts.words >= 60 ? 0 : null,
    found: headings >= 3
      ? `${headings} standard headings were found (${facts.sections.join(", ")}), so each part of the CV can be located.`
      : headings === 2
        ? `Only 2 standard headings were found (${facts.sections.join(", ")}).`
        : "No standard section heading was recognised.",
    todo: "Use the headings a reader expects — Experience, Education, Projects, Skills — spelled plainly. Creative headings such as \"My Journey\" are invisible to software that looks for the standard set.",
    why: "The file had too little text to look for headings.",
  }));

  const bullets = facts.bullets.length;
  const style = facts.bulletStyle;
  out.push(check({
    id: "r_bullets",
    area: "readability",
    label: "One achievement per line",
    points: 3,
    share:
      style === "bullets" && bullets >= 3 ? 1
        : style === "bullets" ? 0.6
          : style === "paragraph" && bullets >= 3 ? 0.6
            : style === "paragraph" ? 0.3
              : facts.words >= 120 ? 0 : null,
    found:
      style === "bullets"
        ? `${bullets} bullet points were read, so each entry can be scanned line by line.`
        : style === "paragraph"
          ? `The entries are written as ${bullets} separate lines rather than bullet points. The audit read each line as an achievement.`
          : "No separate achievement lines were read; the entries are running prose.",
    todo:
      style === "bullets"
        ? undefined
        : "Put one achievement on each line, starting with a bullet. A reader scanning for results finds them in a list, not inside a paragraph.",
    why: "The file had too little text to judge its structure.",
  }));

  const words = facts.words;
  out.push(check({
    id: "r_length",
    area: "readability",
    label: "Length",
    points: 4,
    share: words < 80 ? null : words < 250 ? 0.4 : words <= 950 ? 1 : words <= 1200 ? 0.5 : 0.2,
    found: words < 250
      ? `${words} words. That is thin for a CV — there is room for evidence that is currently missing.`
      : words <= 950
        ? `${words} words, which fits a one- or two-page CV.`
        : `${words} words. At this length a reader starts skimming before the end.`,
    todo: words < 250
      ? "Add the specifics behind each role: what you built, for whom, and what changed. Thin CVs lose to detailed ones at the same experience level."
      : words > 950
        ? "Cut to one or two pages. Drop duties a reader can guess from the job title and keep the lines that carry a result."
        : undefined,
    why: "The file had too little text to judge its length.",
  }));

  const placeholder = PLACEHOLDER.exec(raw);
  out.push(check({
    id: "r_placeholders",
    area: "readability",
    label: "No leftover template text",
    points: 4,
    share: placeholder ? 0 : 1,
    found: placeholder
      ? `Template text is still in the file: "${shorten(placeholder[0], 40)}".`
      : "No placeholder text was found.",
    todo: "Replace or delete the template text. A line that says \"TBD\" or an empty bracket tells the reader the CV was sent before it was finished.",
    evidence: placeholder ? shorten(placeholder[0], 80) : undefined,
  }));

  return out;
}

/* ------------------------------------------------------------------ */
/* Contact                                                             */
/* ------------------------------------------------------------------ */

function contactChecks(facts: CvFacts): Check[] {
  return [
    check({
      id: "c_email", area: "contact", label: "Email address", points: 3,
      share: facts.email ? 1 : 0,
      found: facts.email ? `An email address was found: ${facts.email}` : "No email address was found in the text.",
      todo: "Add an email address as plain text on the CV itself, not inside an image or a header box.",
    }),
    check({
      id: "c_phone", area: "contact", label: "Phone number", points: 2,
      share: facts.phone ? 1 : 0,
      found: facts.phone ? "A phone number was found." : "No phone number was found in the text.",
      todo: "Add a phone number with the country code, written as text.",
    }),
    check({
      id: "c_location", area: "contact", label: "Location", points: 2,
      share: facts.location ? 1 : 0,
      found: facts.location ? `A location was found: ${facts.location}` : "No city or country was found near the top of the CV.",
      todo: "Add the city and country you are applying from. Reviewers use it to judge eligibility and time zone.",
    }),
    check({
      id: "c_links", area: "contact", label: "Links to your work", points: 3,
      share: facts.links.length >= 1 ? 1 : 0,
      found: facts.links.length
        ? `${facts.links.length} link${facts.links.length === 1 ? "" : "s"} found (${facts.links.slice(0, 2).join(", ")}).`
        : "No link to a profile or portfolio was found.",
      todo: "Add a GitHub, LinkedIn or portfolio link written out in full. A reviewer who wants to check your work should not have to search for you.",
    }),
  ];
}

/* ------------------------------------------------------------------ */
/* Bullets                                                             */
/* ------------------------------------------------------------------ */

function bulletChecks(facts: CvFacts): Check[] {
  const out: Check[] = [];
  const roles = facts.experience;
  const dated = roles.filter((r) => looksDated(r.dateRaw));
  const monthLevel = dated.filter((r) => isMonthLevel(r.dateRaw));

  out.push(check({
    id: "b_dates",
    area: "bullets",
    label: "Dates for each role",
    points: 6,
    share: roles.length === 0 ? null : share(dated.length, roles.length),
    found: roles.length === 0
      ? "No experience entries were read, so there are no dates to check."
      : dated.length === roles.length
        ? `Every one of the ${roles.length} role${roles.length === 1 ? "" : "s"} carries a date${monthLevel.length === dated.length ? ", down to the month" : ""}.`
        : `${dated.length} of ${roles.length} roles carry a date.`,
    todo: dated.length === roles.length
      ? undefined
      : `Add a start and end date to ${roles.filter((r) => !looksDated(r.dateRaw)).slice(0, 2).map((r) => `"${shorten(r.org ?? r.label, 40)}"`).join(" and ")}, written as "Sep 2024 – Present". An undated role reads as an omission.`,
    why: "No experience section was read, so dates could not be checked. If your CV has one, its entries are not in a shape this audit can read.",
  }));

  const years = dated.map((r) => startYear(r.dateRaw)).filter((y): y is number => y !== null);
  const ordered = years.every((y, i) => i === 0 || years[i - 1]! >= y);
  out.push(check({
    id: "b_order",
    area: "bullets",
    label: "Newest role first",
    points: 3,
    share: years.length < 2 ? null : ordered ? 1 : 0,
    found: years.length < 2
      ? "Fewer than two dated roles were read, so the order could not be checked."
      : ordered
        ? "The roles run newest first, so the timeline reads top to bottom."
        : "The roles are not in date order.",
    todo: ordered || years.length < 2 ? undefined : "Reorder the roles so the newest is first. A reader should not have to reconstruct your timeline.",
    why: "Fewer than two dated roles were read.",
  }));

  const opensWithAction = (line: string): boolean => {
    const text = line.trim();
    const head = text.split(/\s+/).slice(0, 8).join(" ");
    if (PAST_TENSE.test(head)) return true;
    // "CreditGuard: end-to-end risk classification ... reached 0.79 ROC-AUC" —
    // naming the project first is a normal CV pattern, not a vague duty.
    if (/^[A-Z][\w .-]{2,40}\s*[:—–-]/.test(text) && PAST_TENSE.test(text)) return true;
    return false;
  };
  const verbs = facts.bullets.filter(opensWithAction);
  out.push(check({
    id: "b_verbs",
    area: "bullets",
    label: "Lines open with an action",
    points: 4,
    share: facts.bullets.length < 2 ? null : share(verbs.length, facts.bullets.length),
    found: facts.bullets.length < 2
      ? "Fewer than two bullet points were read, so this could not be checked."
      : `${verbs.length} of ${facts.bullets.length} bullet points open with a verb that says what you did.`,
    todo: facts.bullets.length < 2 ? undefined : "Start each line with the action (built, tested, organised), not with the tool or the team.",
    why: "Fewer than two bullet points were read.",
  }));

  const numbered = facts.bullets.filter((b) => NUMBER.test(b));
  out.push(check({
    id: "b_numbers",
    area: "bullets",
    label: "Results carry a number",
    points: 5,
    share: facts.bullets.length === 0 ? null : share(numbered.length, facts.bullets.length),
    found: facts.bullets.length === 0
      ? "No bullet points were read, so there are no results to measure."
      : numbered.length === 0
        ? `None of the ${facts.bullets.length} bullet points states a quantity.`
        : `${numbered.length} of ${facts.bullets.length} bullet points state a quantity${numbered[0] ? `, for example: "${shorten(bulletText(numbered[0]), 90)}"` : ""}.`,
    todo: numbered.length === facts.bullets.length ? undefined : "Add one number you can support to the lines that carry your main contribution: how many, how often, or how much it changed.",
    evidence: numbered[0] ? shorten(numbered[0], 160) : undefined,
    why: "No bullet points were read.",
  }));

  const statesOutcome = (line: string): boolean =>
    OUTCOME.test(line) ||
    /\d+(?:\.\d+)?\s*%/.test(line) ||
    /\branked\s+\d+/i.test(line) ||
    /\bscored\s+\d/i.test(line) ||
    /(accuracy|precision|recall|f1|roc-auc|auc|rmse|mae|latency|throughput)\D{0,14}\d/i.test(line);
  const withOutcome = facts.bullets.filter(statesOutcome);
  out.push(check({
    id: "b_outcome",
    area: "bullets",
    label: "Lines say what changed",
    points: 4,
    share: facts.bullets.length === 0 ? null : share(withOutcome.length, facts.bullets.length),
    found: facts.bullets.length === 0
      ? "No bullet points were read."
      : withOutcome.length === 0
        ? "The bullet points describe activity but none states an outcome."
        : `${withOutcome.length} of ${facts.bullets.length} bullet points state an outcome, not only an activity.`,
    todo: withOutcome.length === facts.bullets.length ? undefined : "Finish the line with what changed: what got faster, what stopped breaking, what someone could now do.",
    why: "No bullet points were read.",
  }));

  const lengths = facts.bullets.map(wordCount);
  const med = median(lengths);
  const longest = lengths.length ? Math.max(...lengths) : 0;
  out.push(check({
    id: "b_scan",
    area: "bullets",
    label: "Lines stay scannable",
    points: 3,
    share: facts.bullets.length < 3 ? null : med <= 22 && longest <= 40 ? 1 : med <= 30 ? 0.5 : 0,
    found: facts.bullets.length < 3
      ? "Fewer than three bullet points were read, so line length could not be judged."
      : `The median line is ${med} words and the longest is ${longest}.`,
    todo: med <= 22 && longest <= 40 ? undefined : "Break the long lines in two. One idea per line, roughly under 25 words.",
    why: "Fewer than three bullet points were read.",
  }));

  return out;
}

/* ------------------------------------------------------------------ */
/* Fit                                                                 */
/* ------------------------------------------------------------------ */

function fitChecks(facts: CvFacts, target: string | undefined, raw: string): Check[] {
  const out: Check[] = [];
  const summarySection = /(?:^|\n)\s*(summary|profile|about|objective|ملخص|نبذة)[^\n]*\n([\s\S]{0,600}?)(?=\n\s*(?:[A-Z][A-Za-z ]{2,30}|[\u0600-\u06FF ]{2,30})\s*\n|$)/i.exec(raw);
  const summary = summarySection?.[2]?.trim() ?? "";
  const roleWord =
    /\b(intern|internship|assistant|analyst|developer|engineer|technician|designer|accountant|bookkeep\w*|support|administrator|coordinator|qa|tester|teacher|nurse|researcher|data scientist|marketing|sales|manager)\b/i.exec(
      summary || raw.slice(0, 400)
    );

  out.push(check({
    id: "f_target",
    area: "fit",
    label: "Target role is stated",
    points: 6,
    share: summary === "" ? (roleWord ? 0.5 : 0) : roleWord ? 1 : 0.4,
    found: summary === ""
      ? roleWord
        ? `No summary section was read, but the role "${roleWord[0]}" appears near the top.`
        : "No summary section was read, so nothing states what you are applying for."
      : roleWord
        ? `The summary names the target: "${roleWord[0]}".`
        : "A summary was read but it does not name the role you are applying for.",
    todo: roleWord && summary ? undefined : "Put the role you are applying for in the first line of the summary, then the one piece of evidence on this CV that supports it.",
  }));

  const targetText = (target ?? "").trim();
  const skillsInTarget: string[] = [];
  if (targetText && facts.skills.length) {
    const words = new Set(
      targetText.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length >= 3)
    );
    for (const skill of facts.skills) {
      const tokens = skill.toLowerCase().split(/[^a-z0-9+#.]+/).filter((t) => t.length >= 2);
      if (tokens.length && tokens.some((t) => words.has(t))) skillsInTarget.push(skill);
    }
  }

  out.push(check({
    id: "f_skills_match",
    area: "fit",
    label: "Your skills match the target",
    points: 7,
    share: !targetText ? null : facts.skills.length === 0 ? 0 : Math.min(1, skillsInTarget.length / Math.max(3, Math.round(facts.skills.length * 0.4))),
    found: !targetText
      ? "No target description was supplied, so this was not checked."
      : facts.skills.length === 0
        ? "The CV lists no skills, so there is nothing to compare with the target."
        : `${skillsInTarget.length} of the ${facts.skills.length} listed skills appear in the description you pasted${skillsInTarget.length ? ` (${skillsInTarget.slice(0, 4).join(", ")})` : ""}.`,
    todo: !targetText ? undefined : skillsInTarget.length === facts.skills.length ? undefined : "Move the skills the description names to the front of your skills line, and drop the ones it never mentions.",
    why: "Paste the job or scholarship description on the upload screen to check this. Without it there is nothing to compare against.",
  }));

  const targetKeywords = targetText
    ? Array.from(new Set(targetText.toLowerCase().split(/[^a-z0-9+#.]+/).filter((w) => w.length >= 4))).slice(0, 40)
    : [];
  const cvLower = raw.toLowerCase();
  const covered = targetKeywords.filter((k) => cvLower.includes(k));

  out.push(check({
    id: "f_keywords",
    area: "fit",
    label: "The description's wording appears",
    points: 7,
    share: !targetText ? null : targetKeywords.length === 0 ? null : share(covered.length, targetKeywords.length),
    found: !targetText
      ? "No target description was supplied, so this was not checked."
      : `${covered.length} of the ${targetKeywords.length} recurring words in the description appear somewhere in the CV.`,
    todo: !targetText ? undefined : covered.length === targetKeywords.length ? undefined : "Use the description's own words for the things you have already done. Two readers compare them side by side; identical wording is not cheating, it is legibility.",
    why: "Paste the job or scholarship description on the upload screen to check this.",
  }));

  return out;
}

/* ------------------------------------------------------------------ */
/* Evidence                                                            */
/* ------------------------------------------------------------------ */

function evidenceChecks(facts: CvFacts, raw: string): Check[] {
  const out: Check[] = [];
  const projects = facts.projects;
  const withBullets = projects.filter((p) => p.bullets.length > 0);

  out.push(check({
    id: "e_projects",
    area: "evidence",
    label: "A projects section",
    points: 4,
    share: projects.length > 0 ? 1 : 0,
    found: projects.length > 0
      ? `A projects section was found with ${projects.length} entr${projects.length === 1 ? "y" : "ies"}.`
      : "No projects section was found.",
    todo: projects.length > 0 ? undefined : "Add a projects section. For a student, two finished projects show more than any adjective in the summary.",
  }));

  out.push(check({
    id: "e_project_detail",
    area: "evidence",
    label: "Each project explains itself",
    points: 4,
    share: projects.length === 0 ? null : share(withBullets.length, projects.length),
    found: projects.length === 0
      ? "There are no projects to check."
      : withBullets.length === projects.length
        ? "Every project carries at least one line saying what it does or what you did."
        : `${withBullets.length} of ${projects.length} projects carry a line saying what it does.`,
    todo: projects.length === 0 || withBullets.length === projects.length
      ? undefined
      : "Give every project one line: the problem, what you built, and the result.",
    why: "No projects section was read.",
  }));

  const body = `${facts.summary} ${facts.bullets.join(" ")} ${facts.experience.map((e) => e.bullets.join(" ")).join(" ")}`.toLowerCase();
  const backed = facts.skills.filter((s) => body.includes(s.toLowerCase()));
  out.push(check({
    id: "e_skills_backed",
    area: "evidence",
    label: "Skills are shown, not just listed",
    points: 4,
    share: facts.skills.length === 0 ? null : Math.min(1, share(backed.length, facts.skills.length)),
    found: facts.skills.length === 0
      ? "No skills line was read, so there is nothing to compare with the rest of the CV."
      : backed.length === 0
        ? `None of the ${facts.skills.length} listed skills appears anywhere else in the CV.`
        : `${backed.length} of ${facts.skills.length} listed skills also appear in a bullet point (${backed.slice(0, 4).join(", ")}).`,
    todo: facts.skills.length === 0 || backed.length === facts.skills.length
      ? undefined
      : "For each skill you list, add the project where you used it. A skill with nothing behind it reads as a claim.",
    why: "No skills line was read.",
  }));

  const artifact = /(github\.com|gitlab\.com|vercel\.app|netlify\.app|https?:\/\/|deployed|live demo|\bdemo\b|\brepo\b|repository|published|app store|play store)/i.test(raw);
  out.push(check({
    id: "e_artifacts",
    area: "evidence",
    label: "Something a reviewer can open",
    points: 3,
    share: artifact ? 1 : 0,
    found: artifact
      ? "The CV points at something a reviewer can open: a repository, a live demo or a link."
      : "Nothing in the CV points at a repository, demo or link a reviewer could open.",
    todo: artifact ? undefined : "Link one thing that runs. A repository or a live URL is the difference between a claim and a demonstration.",
  }));

  return out;
}

/* ------------------------------------------------------------------ */
/* Assembly                                                            */
/* ------------------------------------------------------------------ */

export interface AuditOptions {
  /** Pasted job or scholarship description. Absent = fit is not checked. */
  target?: string;
}

export function runRules(facts: CvFacts, raw: string, options: AuditOptions = {}): {
  areas: Area[];
  score: number;
  available: number;
  counts: { good: number; stronger: number; attention: number; notChecked: number };
} {
  const byArea: Record<AreaId, Check[]> = {
    readability: readabilityChecks(facts, raw),
    contact: contactChecks(facts),
    bullets: bulletChecks(facts),
    fit: fitChecks(facts, options.target, raw),
    evidence: evidenceChecks(facts, raw),
  };

  const order: AreaId[] = ["readability", "contact", "bullets", "fit", "evidence"];
  const areas: Area[] = order.map((id) => {
    const checks = byArea[id];
    const earned = checks.reduce((sum, c) => sum + (c.earned ?? 0), 0);
    const available = checks.reduce((sum, c) => sum + (c.earned === null ? 0 : c.points), 0);
    return {
      id,
      label: AREA_META[id].label,
      hint: AREA_META[id].hint,
      earned,
      available,
      max: AREA_META[id].max,
      checks,
    };
  });

  const all = areas.flatMap((a) => a.checks);
  const counts = {
    good: all.filter((c) => c.verdict === "good").length,
    stronger: all.filter((c) => c.verdict === "stronger").length,
    attention: all.filter((c) => c.verdict === "attention").length,
    notChecked: all.filter((c) => c.verdict === "not_checked").length,
  };

  return {
    areas,
    score: areas.reduce((sum, a) => sum + a.earned, 0),
    available: areas.reduce((sum, a) => sum + a.available, 0),
    counts,
  };
}

/** How long the fix takes, as a phrase a person can plan around. */
const EFFORT: Record<string, string> = {
  r_text_layer: "A few minutes",
  r_headings: "About half an hour",
  r_bullets: "About half an hour",
  r_length: "Under an hour",
  r_placeholders: "A few minutes",
  c_email: "A few minutes",
  c_phone: "A few minutes",
  c_location: "A few minutes",
  c_links: "A few minutes",
  b_dates: "About half an hour",
  b_order: "A few minutes",
  b_verbs: "About an hour",
  b_numbers: "About an hour",
  b_outcome: "About an hour",
  b_scan: "About half an hour",
  f_target: "A few minutes",
  f_skills_match: "About half an hour",
  f_keywords: "About half an hour",
  e_projects: "About an hour",
  e_project_detail: "About an hour",
  e_skills_backed: "About an hour",
  e_artifacts: "A few minutes",
};

/**
 * The three changes worth starting with: the ones that would add the most
 * points, with ties broken by the order the areas are read in.
 */
export function topChanges(areas: Area[], limit = 3): Change[] {
  const candidates = areas
    .flatMap((area, areaIndex) =>
      area.checks
        .filter((c) => c.earned !== null && c.earned < c.points && c.todo)
        .map((c) => ({ check: c, areaIndex, gain: c.points - (c.earned ?? 0) }))
    )
    .sort((a, b) => b.gain - a.gain || a.areaIndex - b.areaIndex);

  return candidates.slice(0, limit).map(({ check: c, gain }) => ({
    checkId: c.id,
    title: c.todo ?? c.found,
    detail: c.found,
    gain,
    effort: EFFORT[c.id] ?? "Under an hour",
  }));
}

export { PAST_TENSE, OUTCOME, NUMBER, PLACEHOLDER, isBullet };
