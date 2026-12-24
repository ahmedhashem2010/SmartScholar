declare module "pdf-parse" {
  interface PDFData {
    text: string;
    numpages: number;
    numrender: number;
    info: Record<string, unknown>;
    metadata: Record<string, unknown>;
    version: string;
  }

  function pdfParse(data: Buffer | Uint8Array): Promise<PDFData>;
  export default pdfParse;
}

/**
 * The same parser, reached directly. The package entry point is unusable in the
 * bundled server runtime (see the call sites), so every caller imports this
 * path instead.
 */
declare module "pdf-parse/lib/pdf-parse.js" {
  import pdfParse from "pdf-parse";
  export default pdfParse;
}
