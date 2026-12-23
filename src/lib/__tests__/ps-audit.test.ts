import { describe, it, expect } from "vitest";
import { auditStatement } from "@/lib/ps-audit";
import { RULES, RUBRIC_VERSION, SOURCES } from "@/lib/ps-audit/rubric";
import { splitSentences } from "@/lib/ps-audit/engine";
import { readStatement, validateNotes } from "@/lib/ps-audit/ai";

/* Fixtures written for this test. */

const DEFECTIVE = `Ever since I was a child, I have always been passionate about helping people. I am a hard-working and dedicated student and I am a team player. I am very really committed to medicine.

I have participated in many activities and I have gained a lot of experience from them. These experiences have shaped me into who I am today. I have worked on various projects and I am responsible for many tasks.

I am a motivated individual with good communication skills. I have always been interested in medicine because it is a very important field that helps society. Medicine is about helping people in their most difficult moments.

In conclusion, I am eager to join your programme and I am confident that I would be a valuable addition. I hope to broaden my horizons. It is my dream to make a difference in the world and I will never give up on my goals.`;

const CLEAN = `The pump in the Al-Nour garden had been broken for eleven days when I opened it. I was sixteen, it was August, and the tomato beds behind the school wall were turning yellow in a straight line.

Mr. Haddad, who taught chemistry, handed me a spanner and said nothing. I asked him why the pressure gauge sat at zero even when the valve was open. He told me to take the housing apart and look.

Inside, the impeller was packed with grit and a fragment of plastic bottle. I had assumed the pump was dead. It was blocked, which is a different problem, and a new pump would have cost four hundred pounds the school did not have.

I cleaned it and got it right on the second attempt. When the water reached the far beds that evening, three neighbours came out to watch. Mr. Haddad looked at the gauge, then at me, and said, "Now you know why I made you open it."

That afternoon changed what I think engineering is. I had believed it was designing things that work; I now think it is finding out why something has stopped working. I started keeping a notebook of failures after that.

I am applying to the mechanical engineering programme at Cairo University because I want the theory behind the things I have been fixing by feel. The pump taught me that a system fails at its weakest point, and I would like to be able to calculate where that point is.`;

function allFindings(result: ReturnType<typeof auditStatement>) {
  return result.groups.flatMap((g) => g.findings);
}

describe("the checklist", () => {
  it("has a rule for every check the engine can run, and no orphan checks", () => {
    const result = auditStatement(CLEAN);
    for (const finding of allFindings(result)) {
      expect(finding.detail).not.toContain("not implemented");
      expect(finding.why ?? "").not.toContain("does not have");
    }
    expect(result.total).toBe(RULES.length);
  });

  it("quotes a real rubric line and names its source on every check", () => {
    const ids = SOURCES.map((s) => s.id);
    for (const finding of allFindings(auditStatement(CLEAN))) {
      expect(ids).toContain(finding.basis.source);
      expect(finding.basis.quote.length).toBeGreaterThan(15);
      expect(finding.basis.criterion.length).toBeGreaterThan(2);
    }
    expect(RUBRIC_VERSION).toBeTruthy();
  });

  it("counts checks, and never produces a quality score", () => {
    const result = auditStatement(CLEAN);
    expect(result).not.toHaveProperty("score");
    expect(result.passed + result.failed + result.notChecked).toBe(result.total);
  });

  it("gives every failure the sentence that broke it, or a count", () => {
    const result = auditStatement(DEFECTIVE);
    for (const finding of allFindings(result).filter((f) => f.status === "fail")) {
      expect(finding.todo).toBeTruthy();
      expect(Boolean(finding.sentence) || typeof finding.count === "number").toBe(true);
    }
  });
});

describe("what it catches", () => {
  const result = auditStatement(DEFECTIVE);
  const byId = (id: string) => allFindings(result).find((f) => f.ruleId === id)!;

  it("catches the stock phrases the rubric names", () => {
    const stock = byId("stock_phrases");
    expect(stock.status).toBe("fail");
    expect(stock.detail).toContain("passionate");
    expect(stock.sentence).toBeTruthy();
  });

  it("catches contractions and filler", () => {
    const withContraction = auditStatement(`${DEFECTIVE}\n\nI don't think I could have done it without the team.`);
    expect(allFindings(withContraction).find((f) => f.ruleId === "contractions")!.status).toBe("fail");
    expect(byId("filler").status).toBe("fail");
  });

  it("catches a statement that never names the programme", () => {
    expect(byId("programme_refs").status).toBe("fail");
  });

  it("catches a statement with no concrete opening", () => {
    expect(byId("opening_scene").status).toBe("fail");
  });

  it("passes the mechanical checks on a clean statement", () => {
    const clean = auditStatement(CLEAN);
    const cleanById = (id: string) => allFindings(clean).find((f) => f.ruleId === id)!;
    expect(cleanById("contractions").status).toBe("pass");
    expect(cleanById("doubled_words").status).toBe("pass");
    expect(cleanById("stock_phrases").status).toBe("pass");
    expect(cleanById("opening_scene").status).toBe("pass");
    expect(cleanById("programme_refs").status).toBe("pass");
    expect(cleanById("motive").status).toBe("pass");
  });

  it("fails more checks on the defective statement than on the clean one", () => {
    const clean = auditStatement(CLEAN);
    expect(auditStatement(DEFECTIVE).failed).toBeGreaterThan(clean.failed);
  });
});

describe("the limit", () => {
  it("is not checked when no limit was given", () => {
    const result = auditStatement(CLEAN);
    const limit = allFindings(result).find((f) => f.ruleId === "word_limit")!;
    expect(limit.status).toBe("not_checked");
    expect(limit.why).toBeTruthy();
  });

  it("passes inside the limit and fails over it", () => {
    const count = CLEAN.split(/\s+/).filter(Boolean).length;
    const within = allFindings(auditStatement(CLEAN, { limit: { value: count + 10, unit: "words" } }))
      .find((f) => f.ruleId === "word_limit")!;
    const over = allFindings(auditStatement(CLEAN, { limit: { value: 50, unit: "words" } }))
      .find((f) => f.ruleId === "word_limit")!;
    expect(within.status).toBe("pass");
    expect(over.status).toBe("fail");
    expect(over.detail).toContain("over the limit");
  });

  it("checks characters when the application counts characters", () => {
    const findings = allFindings(auditStatement(CLEAN, { limit: { value: 4000, unit: "characters" } }));
    expect(findings.find((f) => f.ruleId === "character_limit")!.status).toBe("pass");
    expect(findings.find((f) => f.ruleId === "word_limit")!.status).toBe("not_checked");
  });
});

describe("reading", () => {
  it("splits sentences without losing abbreviations", () => {
    const sentences = splitSentences("Mr. Haddad handed me a spanner. I took it. He said nothing.");
    expect(sentences).toHaveLength(3);
    expect(sentences[0]).toContain("Mr. Haddad");
  });

  it("reports the counts it used", () => {
    const result = auditStatement(CLEAN);
    expect(result.facts.words).toBeGreaterThan(150);
    expect(result.facts.paragraphs).toBeGreaterThan(3);
    expect(result.facts.characters).toBe(CLEAN.length);
  });
});

describe("the reader's notes", () => {
  it("keeps only notes that quote the student's own words", () => {
    const statement = "I have always been passionate about helping people. I want to study medicine.";
    const raw = {
      paragraphs: [{ index: 1, does: "It states a preference.", earns: true }],
      notes: [
        { sentence: "I have always been passionate about helping people.", problem: "Generic.", fix: "Name the moment.", criterion: "C2_specificity_evidence" },
        { sentence: "A sentence that is not in the essay.", problem: "Invented.", fix: "Nothing.", criterion: "C2_specificity_evidence" },
        { sentence: "I want to study medicine.", problem: "Asserted.", fix: "Say what started it.", criterion: "NOT_A_CRITERION" },
      ],
      priorities: [{ change: "Open on the moment.", criterion: "C2_specificity_evidence", why: "It is the whole essay." }],
    };
    const notes = validateNotes(raw, statement, "groq", "test-model");
    expect(notes.available).toBe(true);
    expect(notes.notes).toHaveLength(1);
    expect(notes.notes[0]!.sentence).toContain("passionate");
    expect(notes.priorities[0]!.criterion).toBe("C2_specificity_evidence");
    expect(notes.paragraphs[0]!.does).toBe("It states a preference.");
  });

  it("caps what it will render and ignores unusable entries", () => {
    const statement = "One sentence only.";
    const raw = {
      notes: Array.from({ length: 20 }, () => ({ sentence: "One sentence only.", problem: "p", fix: "f", criterion: "C1_purpose_fit" })),
      priorities: Array.from({ length: 20 }, () => ({ change: "c", criterion: "C1_purpose_fit", why: "w" })),
      paragraphs: "not an array",
    };
    const notes = validateNotes(raw, statement, "groq", "test-model");
    expect(notes.available && notes.notes.length).toBe(8);
    expect(notes.available && notes.priorities.length).toBe(4);
    expect(notes.available && notes.paragraphs.length).toBe(0);
  });

  it("says plainly that it is unavailable when every provider fails", async () => {
    const saved = { ...process.env };
    delete process.env.GROQ_API_KEY;
    delete process.env.GEMINI_API_KEY;
    delete process.env.AGENTROUTER_API_KEY;
    delete process.env.AI_PROVIDER_API_KEY;
    delete process.env.GOOGLE_API_KEY;
    process.env.AI_REVIEW_FALLBACK = "none";
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    const result = await readStatement("I want to study medicine.");
    globalThis.fetch = realFetch;
    expect(result.available).toBe(false);
    if (!result.available) {
      // The page gets one short line; the provider attempts stay in `detail`.
      expect(result.reason).toContain("could not be reached");
      expect(result.reason).not.toContain("pollinations");
      expect(result.detail).toContain("pollinations");
    }
    process.env = saved;
  });
});
