import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function bounded(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  return value.slice(0, max);
}

function redact(value: string | null): string | null {
  if (!value) return value;
  return value
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, "[redacted-token]")
    .replace(/([?&](?:token|access_token|refresh_token)=)[^&\s]+/gi, "$1[redacted]");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const reference = bounded(body?.reference, 32);
  if (!reference || !/^AP-[A-Z0-9]{8}$/.test(reference)) {
    return json({ error: "Invalid support reference" }, 400);
  }

  const route = bounded(body?.route, 256)?.split(/[?#]/)[0] ?? "/applicant";
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const fingerprint = await sha256(`${forwarded}:${Deno.env.get("PORTAL_ERROR_FINGERPRINT_SALT") ?? "portal-error"}`);
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const oneMinuteAgo = new Date(Date.now() - 60_000).toISOString();
  const { count } = await supabase
    .from("portal_error_log")
    .select("id", { count: "exact", head: true })
    .eq("client_fingerprint", fingerprint)
    .gte("created_at", oneMinuteAgo);
  if ((count ?? 0) >= 10) return json({ error: "Rate limit exceeded" }, 429);

  const { error } = await supabase.from("portal_error_log").insert({
    reference,
    route,
    message: redact(bounded(body?.message, 1000)) ?? "Unknown portal error",
    stack: redact(bounded(body?.stack, 8000)),
    component_stack: redact(bounded(body?.componentStack, 8000)),
    build_id: bounded(body?.buildId, 128),
    browser: redact(bounded(body?.browser, 512)),
    client_fingerprint: fingerprint,
  });

  if (error && error.code !== "23505") {
    console.error("portal error report insert failed", error.code);
    return json({ error: "Unable to record support reference" }, 500);
  }
  return json({ success: true });
});
