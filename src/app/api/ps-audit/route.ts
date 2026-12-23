/**
 * POST /api/ps-audit — a personal statement in, an audit out.
 *
 * Accepts either an uploaded file or pasted text. No session, no database: the
 * audit is a pure function of the text, so there is nothing to store.
 */

import { NextRequest, NextResponse } from "next/server";
import { auditStatement } from "@/lib/ps-audit";
import { readStatement } from "@/lib/ps-audit/ai";
import { extractTextFromBuffer, ExtractError, MAX_BYTES, MAX_CHARS } from "@/lib/ps-audit/extract";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ success: false, error: "Send the statement as a file or as text." }, { status: 400 });
  }

  const rawLimit = form.get("limit");
  const rawUnit = form.get("limitUnit");
  const limitNumber = typeof rawLimit === "string" ? Number(rawLimit) : NaN;
  const limit =
    Number.isFinite(limitNumber) && limitNumber > 0
      ? {
          value: Math.min(60_000, Math.round(limitNumber)),
          unit: (rawUnit === "characters" ? "characters" : "words") as "words" | "characters",
        }
      : undefined;

  const file = form.get("file");
  const pasted = form.get("text");

  try {
    let text: string;
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { success: false, error: "That file is larger than 5 MB. Export a smaller copy and try again." },
          { status: 413 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      text = await extractTextFromBuffer(buffer, file.type, file.name);
    } else if (typeof pasted === "string" && pasted.trim().length >= 40) {
      text = pasted.trim().slice(0, MAX_CHARS);
    } else {
      return NextResponse.json(
        { success: false, error: "Paste the statement or upload a file — there was nothing to read." },
        { status: 400 }
      );
    }

    const result = await auditStatement(text, { limit });

    // The rules run on submit. The reader does not: it sends the student's text
    // to an external provider, so it only runs when the student asks for it.
    const params = new URL(request.url).searchParams;
    const asked = form.get("reader") === "1" || params.get("reader") !== null;
    const requested = params.get("reader");
    const provider =
      requested && requested !== "on" && requested !== "1"
        ? (requested as "groq" | "gemini" | "agentrouter" | "pollinations")
        : undefined;
    const notes = asked ? await readStatement(text, { limit }, { provider }) : undefined;
    return NextResponse.json({ success: true, data: { ...result, notes } });
  } catch (err) {
    if (err instanceof ExtractError) {
      return NextResponse.json(
        { success: false, error: err.message, code: err.code },
        { status: err.code === "too_large" ? 413 : 422 }
      );
    }
    console.error("[ps-audit] audit failed:", err instanceof Error ? err.message : err);
    return NextResponse.json(
      { success: false, error: "The audit could not read that statement. Try pasting the text instead." },
      { status: 500 }
    );
  }
}
