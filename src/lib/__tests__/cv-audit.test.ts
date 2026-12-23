import { describe, it, expect } from "vitest";
import { auditCv } from "@/lib/cv-audit";
import { parseCv } from "@/lib/cv-audit/parse";
import { runRules, TOTAL_POINTS, topChanges } from "@/lib/cv-audit/rules";
import { normaliseNotes, redact } from "@/lib/cv-audit/ai";

/* ------------------------------------------------------------------ */
/* Fixtures                                                            */
/*                                                                     */
/* Written as plain extracted text, which is what the route hands the   */
/* engine. The point of these tests is the honesty rules and the maths, */
/* not the prose.                                                       */
/* ------------------------------------------------------------------ */

const GOOD_CV = `Nour Hassan
Cairo, Egypt
nour.hassan@example.com | +20 100 123 4567
github.com/nourhassan

SUMMARY
Junior backend developer targeting a backend engineering internship.

EXPERIENCE
Backend Intern | Nile Data | Jun 2025 - Present
- Built a REST API in Node.js that served 4,000 requests per day for the reporting team.
- Reduced average query time from 900ms to 220ms by adding two composite indexes.
- Wrote 46 integration tests, which caught 7 regressions before release.
- Documented the deployment steps so the team could ship without me.

Warehouse Assistant | Delta Logistics | Jul 2024 - Aug 2024
- Tracked 120 daily shipments in Excel and flagged 15 mismatches to the supervisor.
- Reorganised the scanning station so each parcel was logged in under 30 seconds.

PROJECTS
SmartScholar Tracker | github.com/nourhassan/tracker
- Built a Next.js dashboard that tracks 30 scholarship deadlines for 12 classmates.
- Deployed it to Vercel and handed it to the student club, where it is still in use.

EDUCATION
BSc Computer Science | Cairo University | 2022 - 2026

SKILLS
Python, TypeScript, PostgreSQL, Docker, Git, REST APIs`;

const THIN_CV = `Omar Said
omar@example.com

SUMMARY
Hardworking and passionate fast learner looking for any opportunity.

EXPERIENCE
Sales Assistant
- Helped with various tasks and worked on whatever needed doing.
- Responsible for day to day tasks in the shop.

SKILLS
Excel, Photoshop, Communication`;

const NO_EXPERIENCE_CV = `Sara Adel
sara@example.com
Alexandria, Egypt

SUMMARY
Student applying for a data analyst internship.

EDUCATION
BSc Statistics | Alexandria University | 2023 - 2027

SKILLS
Python, SQL, Excel`;

/* ------------------------------------------------------------------ */

describe("parseCv", () => {
  it("reads the sections, the roles and their dates", () => {
    const facts = parseCv(GOOD_CV);
    expect(facts.name).toBe("Nour Hassan");
    expect(facts.email).toBe("nour.hassan@example.com");
    expect(facts.location).toBe("Cairo, Egypt");
    expect(facts.sections).toContain("experience");
    expect(facts.sections).toContain("projects");
    expect(facts.experience).toHaveLength(2);
    expect(facts.experience[0]!.dateRaw).toContain("2025");
    expect(facts.projects).toHaveLength(1);
    expect(facts.links.length).toBeGreaterThan(0);
  });

  it("returns null rather than guessing at contact details that are not there", () => {
    const facts = parseCv("Some text with no contacts at all, just words and more words here.");
    expect(facts.email).toBeNull();
    expect(facts.phone).toBeNull();
  });

  it("recognises Arabic section headings", () => {
    const facts = parseCv("أحمد علي\nالخبرات\nمطور | شركة | 2024 - 2025\n- بنيت واجهة برمجية\nالمهارات\nPython, SQL");
    expect(facts.sections).toContain("experience");
    expect(facts.sections).toContain("skills");
  });
});

describe("scoring", () => {
  it("adds up to 90 across the five areas", async () => {
    const result = await auditCv(GOOD_CV, { target: "backend engineering internship Node.js PostgreSQL REST APIs", skipAi: true });
    expect(result.total).toBe(TOTAL_POINTS);
    expect(result.areas.map((a) => a.max)).toEqual([20, 10, 25, 20, 15]);
    expect(result.available).toBe(90);
    expect(result.score).toBeLessThanOrEqual(90);
  });

  it("scores a detailed CV well above a thin one", async () => {
    const good = await auditCv(GOOD_CV, { target: "backend engineering internship", skipAi: true });
    const thin = await auditCv(THIN_CV, { skipAi: true });
    expect(good.score).toBeGreaterThan(thin.score + 20);
  });

  it("never scores a check it could not run as zero", async () => {
    const result = await auditCv(NO_EXPERIENCE_CV, { skipAi: true });
    const dates = result.areas.flatMap((a) => a.checks).find((c) => c.id === "b_dates")!;
    expect(dates.verdict).toBe("not_checked");
    expect(dates.earned).toBeNull();

    // The invariant: every point that could not be checked leaves the
    // denominator, and none of them is counted as a failure.
    const notChecked = result.areas.flatMap((a) => a.checks).filter((c) => c.verdict === "not_checked");
    const deducted = notChecked.reduce((sum, c) => sum + c.points, 0);
    expect(notChecked.every((c) => c.earned === null)).toBe(true);
    expect(deducted).toBeGreaterThan(0);
    expect(result.available).toBe(90 - deducted);
    expect(result.score).toBeLessThanOrEqual(result.available);
  });

  it("leaves fit unchecked when no target was given", async () => {
    const result = await auditCv(GOOD_CV, { skipAi: true });
    const fit = result.areas.find((a) => a.id === "fit")!;
    const match = fit.checks.find((c) => c.id === "f_skills_match")!;
    expect(match.verdict).toBe("not_checked");
    expect(fit.available).toBe(fit.max - 14);
  });

  it("reports nothing as checked when the file has no text", async () => {
    const result = await auditCv("x", { skipAi: true });
    expect(result.parse.status).toBe("no_text");
    expect(result.score).toBeLessThan(10);
  });
});

describe("topChanges", () => {
  it("returns at most three, ordered by what they are worth", async () => {
    const result = await auditCv(THIN_CV, { skipAi: true });
    expect(result.topChanges.length).toBeLessThanOrEqual(3);
    const gains = result.topChanges.map((c) => c.gain);
    expect([...gains].sort((a, b) => b - a)).toEqual(gains);
    for (const change of result.topChanges) {
      expect(change.title.length).toBeGreaterThan(10);
      expect(change.effort.length).toBeGreaterThan(0);
    }
  });

  it("never suggests a change that is worth nothing", () => {
    const areas = runRules(parseCv(GOOD_CV), GOOD_CV, { target: "backend internship" }).areas;
    for (const change of topChanges(areas)) expect(change.gain).toBeGreaterThan(0);
  });
});

describe("the model layer", () => {
  it("is off when no key is configured", async () => {
    const result = await auditCv(GOOD_CV, { skipAi: true });
    expect(result.ai.status).toBe("off");
    expect(result.ai.notes).toEqual([]);
  });

  it("strips the name, email, phone and links before anything leaves the server", () => {
    const facts = parseCv(GOOD_CV);
    const out = redact(GOOD_CV, facts);
    expect(out).not.toContain("nour.hassan@example.com");
    expect(out).not.toContain("100 123 4567");
    expect(out).not.toContain("github.com/nourhassan");
    expect(out).not.toContain("Nour Hassan");
    expect(out).toContain("[email]");
    expect(out).toContain("[link]");
  });

  it("drops notes that are off-contract or empty", () => {
    expect(normaliseNotes({ notes: [{ area: "bullets", verdict: "attention", title: "ok", detail: "short" }] })).toEqual([]);
    expect(normaliseNotes({ notes: [{ area: "not_an_area", verdict: "attention", title: "A long enough title", detail: "A detail that is definitely long enough." }] })).toEqual([]);
    expect(normaliseNotes(null)).toEqual([]);
    const kept = normaliseNotes({ notes: [{ area: "bullets", verdict: "attention", title: "Bullets bury the result", detail: "The line about the API names the tool but not what it changed." }] });
    expect(kept).toHaveLength(1);
    expect(kept[0]!.area).toBe("bullets");
  });
});
