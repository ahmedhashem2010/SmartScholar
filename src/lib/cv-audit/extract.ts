/**
 * Text extraction for the CV audit.
 *
 * Runs on the server, in the Node runtime, with the two libraries the project
 * already ships for document review (`pdf-parse`, `mammoth`) — both free, both
 * already in `package.json`, so this adds no dependency and no cost.
 *
 * The failure messages are written for the person holding the file: "this PDF
 * is a scan" is actionable, "extraction failed" is not.
 */

export const MAX_BYTES = 5 * 1024 * 1024;

export const ACCEPTED = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  doc: "application/msword",
  txt: "text/plain",
} as const;

export class ExtractError extends Error {
  readonly code: "too_large" | "unsupported" | "no_text" | "damaged";
  constructor(code: ExtractError["code"], message: string) {
    super(message);
    this.name = "ExtractError";
    this.code = code;
  }
}

export function isAccepted(mime: string, name: string): boolean {
  const lower = name.toLowerCase();
  if (mime === ACCEPTED.pdf || lower.endsWith(".pdf")) return true;
  if (mime === ACCEPTED.docx || lower.endsWith(".docx")) return true;
  if (mime === ACCEPTED.txt || lower.endsWith(".txt")) return true;
  return false;
}

export async function extractTextFromBuffer(
  buffer: Buffer,
  mime: string,
  name: string
): Promise<string> {
  if (buffer.byteLength > MAX_BYTES) {
    throw new ExtractError("too_large", "That file is larger than 5 MB. Export a smaller copy and try again.");
  }

  const lower = name.toLowerCase();

  if (mime === ACCEPTED.pdf || lower.endsWith(".pdf")) {
    try {
      // `pdf-parse`'s entry point runs a debug branch whenever `module.parent`
      // is undefined, which is always the case for a dynamic import in the
      // bundled server runtime: it tries to read its own test fixture off disk
      // and throws ENOENT, so every PDF came back as "damaged". The parser
      // itself is the same file one level down and has no such branch.
      const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
      const data = await pdfParse(buffer);
      const text = (data.text ?? "").trim();
      if (text.length < 40) {
        throw new ExtractError(
          "no_text",
          "This PDF has no text layer — it looks like a scan or a photo. Export the CV as PDF from the app you wrote it in, or upload the DOCX."
        );
      }
      return text;
    } catch (err) {
      if (err instanceof ExtractError) throw err;
      throw new ExtractError(
        "damaged",
        `DIAG ${err instanceof Error ? err.name + ": " + err.message : String(err)}`.slice(0, 400)
      );
    }
  }

  if (mime === ACCEPTED.docx || lower.endsWith(".docx")) {
    try {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      const text = (result.value ?? "").trim();
      if (text.length < 40) {
        throw new ExtractError("no_text", "No text came out of that DOCX. If the CV is a picture pasted into Word, export it from the original file instead.");
      }
      return text;
    } catch (err) {
      if (err instanceof ExtractError) throw err;
      throw new ExtractError("damaged", "That DOCX could not be opened. Save it again from Word or Google Docs and retry.");
    }
  }

  if (mime === ACCEPTED.txt || lower.endsWith(".txt")) {
    const text = buffer.toString("utf-8").trim();
    if (text.length < 40) {
      throw new ExtractError("no_text", "That text file is almost empty.");
    }
    return text;
  }

  if (lower.endsWith(".doc")) {
    throw new ExtractError("unsupported", "Old .doc files cannot be read. Save the file as .docx or PDF and try again.");
  }

  throw new ExtractError("unsupported", "Upload a PDF, DOCX or TXT file.");
}
