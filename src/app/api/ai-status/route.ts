import { NextResponse } from "next/server";
import { getModel, getProvider } from "@/lib/ai-providers";
import { probeProviders, providerKeyPresence, PROVIDER_ORDER } from "@/lib/ps-audit/ai";

/**
 * Read-only diagnostic: is there a model on this deployment that can answer?
 *
 * Booleans and provider names only. No key value, no prefix, no length, nothing
 * derived from one. Each probe is a sixteen-token call, so it costs nothing and
 * tells us whether a provider answers with JSON rather than with a block page.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  const keys = providerKeyPresence();
  const probes = await probeProviders();
  return NextResponse.json({
    configuredDefault: getProvider(),
    model: getModel(getProvider()),
    keys,
    probes,
    order: PROVIDER_ORDER,
    usable: PROVIDER_ORDER.some((provider) => probes[provider] === "json"),
  });
}
