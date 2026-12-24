/**
 * Text extraction for the statement audit.
 *
 * Same two libraries the project already ships (`pdf-parse`, `mammoth`), so no
 * new dependency. The messages are written for the student holding the file.
 */

export const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_CHARS = 40_000;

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
  return (
    mime === "application/pdf" || lower.endsWith(".pdf") ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || lower.endsWith(".docx") ||
    mime === "text/plain" || lower.endsWith(".txt") ||
    mime === "text/markdown" || lower.endsWith(".md")
  );
}

export async function extractTextFromBuffer(buffer: Buffer, mime: string, name: string): Promise<string> {
  if (buffer.byteLength > MAX_BYTES) {
    throw new ExtractError("too_large", "That file is larger than 5 MB. Export a smaller copy and try again.");
  }
  const lower = name.toLowerCase();

  if (mime === "application/pdf" || lower.endsWith(".pdf")) {
    try {
      // Same reason as the CV audit: the package entry point has a debug branch
      // that throws in a bundled runtime. Import the parser itself.
      const pdfParse = (await import("pdf-parse/lib/pdf-parse.js")).default;
      const data = await pdfParse(buffer);
      const text = (data.text ?? "").trim();
      if (text.length < 80) {
        throw new ExtractError(
          "no_text",
          "This PDF has no text layer — it looks like a scan or a photo. Export the statement as PDF from the app you wrote it in, or paste the text instead."
        );
      }
      return text;
    } catch (err) {
      if (err instanceof ExtractError) throw err;
      throw new ExtractError("damaged", "That PDF could not be opened. It may be password-protected or damaged.");
    }
  }

  if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" || lower.endsWith(".docx")) {
    try {
      const mammoth = await import("mammoth");
      const result = await mammoth.extractRawText({ buffer });
      const text = (result.value ?? "").trim();
      if (text.length < 80) {
        throw new ExtractError("no_text", "No text came out of that DOCX. Save it again from Word or Google Docs and retry.");
      }
      return text;
    } catch (err) {
      if (err instanceof ExtractError) throw err;
      throw new ExtractError("damaged", "That DOCX could not be opened. Save it again and retry.");
    }
  }

  if (lower.endsWith(".doc")) {
    throw new ExtractError("unsupported", "Old .doc files cannot be read. Save the file as .docx or PDF and try again.");
  }

  if (mime === "text/plain" || mime === "text/markdown" || lower.endsWith(".txt") || lower.endsWith(".md")) {
    const text = buffer.toString("utf-8").trim();
    if (text.length < 40) throw new ExtractError("no_text", "That file is almost empty.");
    return text;
  }

  throw new ExtractError("unsupported", "Upload a PDF, DOCX or TXT file, or paste the text.");
}
