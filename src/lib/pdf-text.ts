/**
 * Text out of a PDF, for every place the site reads one: the CV audit, the
 * statement audit and document review.
 *
 * WHY NOT `pdf-parse`
 * `pdf-parse` 1.1.4 bundles pdf.js 1.10.88, which refuses the cross-reference
 * tables that Chrome, Word and LibreOffice write today: "bad XRef entry". On
 * the deployed site that meant every PDF a student uploaded came back as
 * "could not be opened", while DOCX worked, so the audits looked broken for
 * exactly the format most people have. `unpdf` wraps a current pdf.js and is
 * built to run in a serverless function with no worker and no canvas.
 */
export async function pdfText(buffer: Buffer): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text } = await extractText(pdf, { mergePages: true });
  return String(text ?? "").trim();
}
