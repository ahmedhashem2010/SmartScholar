/**
 * POST /api/cv-audit — one CV in, one audit out.
 *
 * No session and no database: the audit is a pure function of the file, so
 * there is nothing to store and nothing that could write to the wrong user's
 * row. That also means the page works for a visitor who has not signed up,
 * which is the point of a tool like this.
 *
 * The file is read in memory and never saved.
 */

import { NextRequest, NextResponse } from "next/server";
import { auditCv } from "@/lib/cv-audit";
import { extractTextFromBuffer, ExtractError, MAX_BYTES } from "@/lib/cv-audit/extract";
import { aiEnabled } from "@/lib/cv-audit/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * GET /api/cv-audit — is the optional model layer switched on?
 *
 * The upload card asks this before anything runs so it can say, in advance,
 * whether the CV's text will leave the server. Without a key it never does.
 */
export async function GET() {
  return NextResponse.json({ success: true, data: { aiNotes: aiEnabled() } });
}

export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ success: false, error: "Send the CV as a file upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ success: false, error: "No file was uploaded." }, { status: 400 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { success: false, error: "That file is larger than 5 MB. Export a smaller copy and try again." },
      { status: 413 }
    );
  }

  const rawTarget = form.get("target");
  const target = typeof rawTarget === "string" && rawTarget.trim() ? rawTarget.trim().slice(0, 4000) : undefined;

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractTextFromBuffer(buffer, file.type, file.name);
    const result = await auditCv(text, { target });
    return NextResponse.json({ success: true, data: result });
  } catch (err) {
    if (err instanceof ExtractError) {
      // The message is written for the person holding the file, so it is safe
      // to return as-is; the code lets the page pick an icon.
      return NextResponse.json(
        { success: false, error: err.message, code: err.code },
        { status: err.code === "too_large" ? 413 : 422 }
      );
    }
    console.error("[cv-audit] audit failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { success: false, error: "The audit could not read that file. Try exporting it again as PDF or DOCX." },
      { status: 500 }
    );
  }
}
