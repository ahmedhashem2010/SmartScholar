/**
 * THE RULES, AND WHERE EACH ONE COMES FROM.
 *
 * This file is the whole checklist. Every rule names the university rubric line
 * it is drawn from and quotes that line verbatim, so a reader can check the
 * rule against the source rather than take it on trust. Nothing here judges
 * whether a statement is good: each rule counts something that is true by
 * construction — a limit, a contraction, a phrase, the presence of a paragraph.
 *
 * The research that produced this file measured a rule-based quality score
 * against published human judgements: 74.5% agreement where answering "strong"
 * to everything agrees 94.5%. So no quality score ships. What ships is the
 * count of checks passed, and the sentences that failed them.
 *
 * To change the checklist, edit this file only: the engine knows how to run the
 * `kind` values below and nothing else.
 */

import type { Basis, GroupId, SourceId } from "./types";

export const RUBRIC_VERSION = "ps-checklist-1.0";

export const SOURCES: { id: SourceId; name: string; title: string; url: string }[] = [
  {
    id: "vcu",
    name: "VCU Career Services",
    title: "Personal Statements rubric (review sheet)",
    url: "https://careers.vcu.edu/media/career-services/PersonalStatementRubric_24.pdf",
  },
  {
    id: "utaustin",
    name: "UT Austin",
    title: "Personal statement rubric (pre-health)",
    url: "",
  },
  {
    id: "bowdoin",
    name: "Bowdoin College",
    title: "Personal statement rubric",
    url: "",
  },
];

/** Rubric lines, quoted verbatim, used by more than one rule. */
const Q = {
  vcuMaturity:
    "Relies on lofty and/or generalized language referring to such things as \u201cpassion,\u201d \u201clifelong dream,\u201d \u201chelping people.\u201d",
  vcuSpecific:
    "Offers specific examples or anecdotes to illustrate relevant experiences or qualities.",
  vcuSignificance:
    "Discussion of experience remains superficial, making only generic observations.",
  vcuMotivation:
    "Seems to be applying to the profession rather than the program.",
  vcuFieldAware:
    "Seems overly technical, perhaps \u201cteaching the doctor medicine.\u201d",
  utStructure:
    "Writing is well-organized with logical progression. Smooth transitions and connections between ideas and paragraphs.",
  utStructureWeak: "Ideas are not well organized. Flow is disrupted by poor transitions.",
  utClarity:
    "Ideas and points made are clear, precise, and concise throughout. Writing is easy to follow.",
  utClarityWeak: "Writing is generally unclear or wordy. Key points are somewhat difficult to follow.",
  utTone: "Tone and/or voice sounds generic, forced, or clich\u00e9.",
  utReflection:
    "Minimal self-reflection; focus is primarily on describing experiences rather than their impact on learning or personal growth.",
  utCompetencies:
    "Mentions skills or competencies without connection to experiences or examples. Relies more on \u201ctelling\u201d instead of \u201cshowing.\u201d",
  bowdoinContent:
    "Content is off-topic, vague, generic. No clear examples provided. Far over or under character limit. Contains \u201cfiller\u201d or clich\u00e9s.",
  bowdoinOrganization:
    "Paragraphs lack coherence, direction, topic sentences. No clear thesis, theme, or story.",
  bowdoinGrammar:
    "Excessive grammatical errors distract from overall fluency. Sentence structure awkward or does not flow.",
  bowdoinPurpose:
    "Author is reflective and clearly expresses motivation and professional goals.",
};

export type CheckKind =
  | "word_limit"
  | "character_limit"
  | "contractions"
  | "doubled_words"
  | "missing_space"
  | "double_space"
  | "misspellings"
  | "all_caps"
  | "initial_i"
  | "repeated_openings"
  | "stock_phrases"
  | "filler"
  | "superlatives"
  | "motive"
  | "programme_refs"
  | "bare_claims"
  | "generic_profession"
  | "opening_scene"
  | "closing_paragraph"
  | "paragraph_count"
  | "transitions";

export interface Rule {
  id: string;
  group: GroupId;
  label: string;
  kind: CheckKind;
  params?: Record<string, unknown>;
  basis: Basis;
  todo?: string;
  /** This rule cannot run unless the student supplied the limit. */
  needsLimit?: "words" | "characters";
}

export const GROUPS: { id: GroupId; label: string; hint: string }[] = [
  {
    id: "requirements",
    label: "The application's own limits",
    hint: "Word and character counts, against the number you give us",
  },
  {
    id: "mechanics",
    label: "Mechanics",
    hint: "Surface errors a reader notices without meaning to",
  },
  {
    id: "language",
    label: "Language",
    hint: "Stock phrases and filler, taken from the rubrics' own examples",
  },
  {
    id: "content",
    label: "What the statement contains",
    hint: "Presence of a motive, the programme, and evidence behind claims",
  },
  {
    id: "structure",
    label: "Structure",
    hint: "Opening, closing, paragraphs and how they connect",
  },
];

export const RULES: Rule[] = [
  /* ---------------- requirements ---------------- */
  {
    id: "word_limit",
    group: "requirements",
    label: "Inside the word limit",
    kind: "word_limit",
    needsLimit: "words",
    basis: { source: "bowdoin", criterion: "Content", quote: Q.bowdoinContent },
    todo: "Cut to the limit. Anything over is usually truncated before it is read, and the cut is easier when you remove a whole example than when you trim words.",
  },
  {
    id: "character_limit",
    group: "requirements",
    label: "Inside the character limit",
    kind: "character_limit",
    needsLimit: "characters",
    basis: { source: "bowdoin", criterion: "Content", quote: Q.bowdoinContent },
    todo: "Cut to the character count. Applications that count characters usually count spaces too.",
  },

  /* ---------------- mechanics ---------------- */
  {
    id: "contractions",
    group: "mechanics",
    label: "No contractions",
    kind: "contractions",
    basis: { source: "vcu", criterion: "authentic voice", quote: "has a personable voice with a good balance of friendliness and formality" },
    todo: "Write the words out in full. \u201cDon\u2019t\u201d reads as casual in a document that is asking for a place.",
  },
  {
    id: "doubled_words",
    group: "mechanics",
    label: "No doubled words",
    kind: "doubled_words",
    basis: { source: "bowdoin", criterion: "Grammar", quote: Q.bowdoinGrammar },
    todo: "Delete the repeated word.",
  },
  {
    id: "missing_space",
    group: "mechanics",
    label: "Space after punctuation",
    kind: "missing_space",
    basis: { source: "bowdoin", criterion: "Grammar", quote: Q.bowdoinGrammar },
    todo: "Add the space. It is the kind of detail a reader notices without being able to say why.",
  },
  {
    id: "double_space",
    group: "mechanics",
    label: "No double spaces",
    kind: "double_space",
    basis: { source: "bowdoin", criterion: "Grammar", quote: Q.bowdoinGrammar },
    todo: "Run one pass for double spaces; most word processors have a find-and-replace for it.",
  },
  {
    id: "misspellings",
    group: "mechanics",
    label: "Common misspellings",
    kind: "misspellings",
    basis: { source: "bowdoin", criterion: "Grammar", quote: Q.bowdoinGrammar },
    todo: "Correct each one. These are the spellings a spell-checker sometimes lets through.",
  },
  {
    id: "all_caps",
    group: "mechanics",
    label: "No shouted words",
    kind: "all_caps",
    basis: { source: "utaustin", criterion: "Authenticity & Tone", quote: Q.utTone },
    todo: "Write acronyms in normal case unless they are genuinely standard in capitals.",
  },
  {
    id: "initial_i",
    group: "mechanics",
    label: "Sentences don\u2019t all start with \u201cI\u201d",
    kind: "initial_i",
    params: { maxShare: 0.6 },
    basis: { source: "bowdoin", criterion: "Grammar", quote: Q.bowdoinGrammar },
    todo: "Start some sentences with the thing rather than yourself: the ward, the shift, the letter.",
  },
  {
    id: "repeated_openings",
    group: "mechanics",
    label: "Sentence openings vary",
    kind: "repeated_openings",
    params: { maxRepeat: 2 },
    basis: { source: "bowdoin", criterion: "Grammar", quote: Q.bowdoinGrammar },
    todo: "Two sentences in a row starting the same way reads as a tic. Rework one of them.",
  },

  /* ---------------- language ---------------- */
  {
    id: "stock_phrases",
    group: "language",
    label: "No stock phrases",
    kind: "stock_phrases",
    basis: { source: "vcu", criterion: "maturity", quote: Q.vcuMaturity },
    todo: "Replace each with the specific thing you mean. The phrase is a summary of a story the reader has not been told yet.",
  },
  {
    id: "filler",
    group: "language",
    label: "No filler words",
    kind: "filler",
    basis: { source: "bowdoin", criterion: "Content", quote: Q.bowdoinContent },
    todo: "Delete the word. In almost every case the sentence is stronger without it.",
  },
  {
    id: "superlatives",
    group: "language",
    label: "No superlatives about yourself",
    kind: "superlatives",
    basis: { source: "vcu", criterion: "asset to the programme", quote: "Comes across as pompous or conceited." },
    todo: "Show the thing and let the reader conclude it. \u201cPerfect fit\u201d is a conclusion you cannot make for them.",
  },

  /* ---------------- content ---------------- */
  {
    id: "motive",
    group: "content",
    label: "A stated reason for this field",
    kind: "motive",
    basis: { source: "utaustin", criterion: "Motivation & Fit", quote: "Mentions interest in healthcare or profession, but explanation of WHY this profession was chosen is limited." },
    todo: "Add one sentence that says why this field, in your own terms, connected to something that happened to you.",
  },
  {
    id: "programme_refs",
    group: "content",
    label: "Names the programme, faculty or courses",
    kind: "programme_refs",
    params: { min: 1 },
    basis: { source: "vcu", criterion: "motivation for the programme", quote: Q.vcuMotivation },
    todo: "Name the programme, a faculty member or a specific course you want to take, and say what you would do with it.",
  },
  {
    id: "bare_claims",
    group: "content",
    label: "Claims are shown, not only stated",
    kind: "bare_claims",
    basis: { source: "utaustin", criterion: "Demonstration of core competencies", quote: Q.utCompetencies },
    todo: "For each adjective you claim about yourself, add the moment that proves it — or delete the adjective.",
  },
  {
    id: "generic_profession",
    group: "content",
    label: "No \u201cthe field is about\u2026\u201d generalisations",
    kind: "generic_profession",
    basis: { source: "vcu", criterion: "field awareness", quote: Q.vcuFieldAware },
    todo: "Cut the sentence that explains the profession to the reader. They know it; they want to know what you saw.",
  },

  /* ---------------- structure ---------------- */
  {
    id: "opening_scene",
    group: "structure",
    label: "Opens with something concrete",
    kind: "opening_scene",
    basis: { source: "vcu", criterion: "specific examples", quote: Q.vcuSpecific },
    todo: "Open inside a moment — a place, a number, something someone said — rather than with a general statement about yourself.",
  },
  {
    id: "closing_paragraph",
    group: "structure",
    label: "A closing paragraph that lands",
    kind: "closing_paragraph",
    params: { minWords: 25 },
    basis: { source: "bowdoin", criterion: "Individuality", quote: "Memorable conclusion." },
    todo: "Give the statement a last paragraph that looks forward, rather than stopping after the final anecdote.",
  },
  {
    id: "paragraph_count",
    group: "structure",
    label: "Between 4 and 8 paragraphs",
    kind: "paragraph_count",
    params: { min: 4, max: 8 },
    basis: { source: "bowdoin", criterion: "Organization", quote: Q.bowdoinOrganization },
    todo: "Break or merge paragraphs so each one has a single job, and aim for four to eight of them.",
  },
  {
    id: "transitions",
    group: "structure",
    label: "Ideas connect",
    kind: "transitions",
    params: { min: 3 },
    basis: { source: "utaustin", criterion: "Structure & Flow", quote: Q.utStructure },
    todo: "Add the connective that shows how the next paragraph follows from the last.",
  },
];

/** The exact phrases the rules look for. All drawn from the sources' examples. */
export const LISTS = {
  /** VCU names these three by name; the rest are the same family of stock language. */
  stock: [
    "passion", "passionate", "lifelong dream", "dream come true", "ever since i was a child",
    "since i was a child", "since i was young", "always been fascinated", "always been interested",
    "make a difference", "making a difference", "helping people", "help people", "change the world",
    "changed my life", "life-changing", "comfort zone", "hard work pays off", "never give up",
    "never gave up", "follow my dreams", "pursue my dreams", "the best version of myself",
    "in today's society", "in today\u2019s world", "it is important to note", "delve", "tapestry",
    "journey", "testament to", "unique opportunity", "once in a lifetime", "full circle",
    "fuel my", "ignited my", "sparked my", "not only", "but also", "more than just",
    "at the end of the day", "in conclusion", "little did i know", "my heart sank", "a wave of",
    "i was overjoyed", "i knew from that moment", "from that day forward", "i have always believed",
    "the world needs", "be the change", "give back to my community",
  ],
  filler: [
    "very", "really", "basically", "actually", "quite", "in order to", "sort of", "kind of",
    "just", "truly", "extremely", "incredibly", "a lot of", "lots of", "definitely", "absolutely",
  ],
  superlatives: [
    "my greatest", "the greatest", "the most important", "the best", "extremely proud",
    "incredibly proud", "truly honored", "truly honoured", "honored and humbled",
    "most rewarding", "most meaningful", "perfect fit", "ideal candidate", "uniquely qualified",
  ],
  misspellings: [
    "alot", "irregardless", "recieve", "seperate", "definately", "occured", "untill", "thier", "wich",
  ],
  motive: [
    "because i want", "because i hope", "because i intend", "because i plan", "because i chose",
    "because i choose", "because i decided", "my goal is", "i want to become", "i want to pursue",
    "i want to study", "i want to train", "i intend to", "i hope to study", "i am applying",
    "i plan to",
  ],
  programme: [
    "program", "programme", "department", "faculty", "curriculum", "course", "clinic",
    "rotation", "residency", "fellowship", "laboratory", "centre", "center", "professor",
    "university", "college", "school of",
  ],
  bareClaimAdjectives: [
    "hard-working", "hardworking", "passionate", "dedicated", "committed", "determined",
    "motivated", "organized", "organised", "responsible", "detail-oriented", "team player",
    "leader", "diligent", "resilient", "creative", "curious", "empathetic", "compassionate",
  ],
  genericProfession: [
    "medicine is", "healthcare is", "health care is", "doctors are", "law is", "lawyers are",
    "nursing is", "nurses are", "research is", "science is", "dentistry is", "pharmacy is",
  ],
  transitions: [
    "however", "moreover", "furthermore", "nevertheless", "yet", "still", "instead", "but",
    "because", "although", "though", "while", "after", "before", "when", "that night",
    "the next", "by the time",
  ],
};

/** Words that open a sentence without being a concrete detail. */
export const COMMON_CAPITALS = new Set(
  `I The A An My In On At It This That These Those When After Before While As For But And So If Because Although Since Though He She They We You His Her Their Our Your Its Not No Yes One Two Three There Then Now Here What Who Why How All Some Many Most Every Each Another Such Both Few More Less Very Just Even Only Also However Therefore Thus Instead Rather Later Soon Still Yet Despite Besides Beyond During Within Without Across Along Around Through Toward Towards Mr Mrs Ms Dr`.split(" ")
);

export const NOT_ASSESSED = [
  "Whether the statement is good, memorable or convincing \u2014 no rule can decide that",
  "Voice and individuality: a clich\u00e9-free statement can still have no voice of its own",
  "Whether what you describe actually happened",
  "Whether you are admissible, or a good fit for a particular cohort",
  "Whether the statement answers a specific prompt \u2014 that needs the prompt text",
];

/**
 * The nine criteria the checks are banded under. These are the rubric's own
 * criteria, not an invented grouping, so a band on the page means the same
 * thing it means in the documents the quotes come from.
 *
 * C3 and C5 are here deliberately even though no rule can decide them: the page
 * shows them as largely unjudged rather than silently dropping them, because a
 * criterion that disappears reads as a criterion that passed.
 */
export interface Criterion {
  id: string;
  name: string;
  about: string;
}

export const CRITERIA: Criterion[] = [
  { id: "C1_purpose_fit", name: "Purpose, motivation and fit", about: "why this field, why this programme, and whether the statement answers that question" },
  { id: "C2_specificity_evidence", name: "Specificity and evidence", about: "whether claims are shown with a concrete moment, number, name or object rather than asserted" },
  { id: "C3_reflection_growth", name: "Reflection and growth", about: "what the writer made of an experience and what changed in their thinking" },
  { id: "C4_structure_flow", name: "Structure and flow", about: "whether the essay is built in an order a reader can follow, and whether it ends somewhere" },
  { id: "C5_voice_individuality", name: "Voice and individuality", about: "whether the writing sounds like one person rather than any applicant" },
  { id: "C6_tone_cliche", name: "Tone", about: "stock language, pomposity, and the phrases every applicant uses" },
  { id: "C7_clarity_precision", name: "Clarity and precision", about: "whether sentences say one thing, plainly, without filler or sprawl" },
  { id: "C8_mechanics", name: "Mechanics", about: "grammar, spelling, spacing and the application's own limits" },
  { id: "C9_field_competence", name: "Field knowledge", about: "whether the writer understands the field without lecturing the reader about it" },
];

/** Which criterion each check belongs to. One rule, one band. */
export const RULE_CRITERION: Record<string, string> = {
  word_limit: "C8_mechanics",
  character_limit: "C8_mechanics",
  contractions: "C6_tone_cliche",
  doubled_words: "C8_mechanics",
  missing_space: "C8_mechanics",
  double_space: "C8_mechanics",
  misspellings: "C8_mechanics",
  all_caps: "C7_clarity_precision",
  initial_i: "C7_clarity_precision",
  repeated_openings: "C7_clarity_precision",
  stock_phrases: "C6_tone_cliche",
  filler: "C7_clarity_precision",
  superlatives: "C6_tone_cliche",
  motive: "C1_purpose_fit",
  programme_refs: "C1_purpose_fit",
  bare_claims: "C2_specificity_evidence",
  generic_profession: "C9_field_competence",
  opening_scene: "C2_specificity_evidence",
  closing_paragraph: "C4_structure_flow",
  paragraph_count: "C4_structure_flow",
  transitions: "C4_structure_flow",
};
