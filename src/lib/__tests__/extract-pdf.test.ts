import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { extractTextFromBuffer } from "@/lib/cv-audit/extract";

/**
 * A real PDF, not a mock. `pdf-parse`'s entry point throws ENOENT the moment it
 * is imported in a bundled runtime, and the extract helper turned every such
 * failure into "that PDF could not be opened" — so the CV audit and the
 * statement audit both refused every PDF a student uploaded. This test fails
 * on that regression and passes once the parser is imported directly.
 */
// jsdom gives `import.meta.url` an http scheme, so the fixture is resolved from
// the project root instead.
const pdf = readFileSync(path.join(process.cwd(), "src/lib/__tests__/fixtures/sample-cv.pdf"));

describe("PDF text extraction", () => {
  it("reads the text of a real PDF instead of calling it damaged", async () => {
    const text = await extractTextFromBuffer(pdf, "application/pdf", "cv.pdf");
    expect(text).toContain("Youssef Ibrahim");
    expect(text.length).toBeGreaterThan(40);
  });

  it("still refuses a file that is not a PDF", async () => {
    await expect(
      extractTextFromBuffer(Buffer.from("not a pdf at all, just bytes"), "application/pdf", "cv.pdf")
    ).rejects.toMatchObject({ code: "damaged" });
  });
});
