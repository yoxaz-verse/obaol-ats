import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { sendAuthEmail } from "../_shared/email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;
const MAX_ATTEMPTS = 4;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function verificationContent(link: string) {
  return {
    subject: "Verify your email — OBAOL",
    text: `Verify your OBAOL applicant email address: ${link}\n\nThis link expires in 24 hours. You can continue using the applicant portal before verification.`,
    html: `<p>Verify your email address for the OBAOL applicant portal.</p><p><a href="${link}">Verify email address</a></p><p>This link expires in 24 hours. You can continue using the applicant portal before verification.</p>`,
  };
}

async function issueVerification(
  supabase: SupabaseClient,
  userId: string,
  emailValue: string,
  options: { enforceCooldown: boolean; retryOf?: string; attemptCount?: number } = { enforceCooldown: true },
) {
  const email = normalizeEmail(emailValue);
  if (!email) return { error: "Account email is unavailable", status: 400 };

  const { data: latest } = await supabase
    .from("applicant_email_verifications")
    .select("id, created_at, status")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (options.enforceCooldown && latest?.created_at) {
    const remaining = RESEND_COOLDOWN_MS - (Date.now() - new Date(latest.created_at).getTime());
    if (remaining > 0) {
      return { error: "Please wait before requesting another verification email", status: 429, retryAfter: Math.ceil(remaining / 1000) };
    }
  }

  await supabase
    .from("applicant_email_verifications")
    .update({ status: "replaced", next_attempt_at: null })
    .eq("user_id", userId)
    .in("status", ["pending", "sent", "failed"]);

  const token = randomToken();
  const tokenHash = await sha256(token);
  const expiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
  const { data: attempt, error: insertError } = await supabase
    .from("applicant_email_verifications")
    .insert({
      user_id: userId,
      email,
      token_hash: tokenHash,
      expires_at: expiresAt,
      attempt_count: options.attemptCount ?? 1,
    })
    .select("id")
    .single();

  if (insertError || !attempt) return { error: "Unable to create verification request", status: 500 };

  const appUrl = (Deno.env.get("PUBLIC_APP_URL") ?? "https://hiring.obaol.com").replace(/\/$/, "");
  const link = `${appUrl}/applicant/verify-email?token=${encodeURIComponent(token)}`;
  const content = verificationContent(link);
  const delivery = await sendAuthEmail({
    supabase,
    to: email,
    subject: content.subject,
    html: content.html,
    text: content.text,
    templateType: "auth_signup",
    metadata: { user_id: userId, verification_id: attempt.id, source: options.retryOf ? "automatic_retry" : "applicant" },
  });

  if (delivery.success) {
    await supabase.from("applicant_email_verifications").update({
      status: "sent",
      sent_at: new Date().toISOString(),
      last_error: null,
      next_attempt_at: null,
    }).eq("id", attempt.id);
    return { success: true, status: "sent" };
  }

  const nextAttemptAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();
  await supabase.from("applicant_email_verifications").update({
    status: "failed",
    last_error: delivery.error?.slice(0, 500) ?? "Delivery failed",
    next_attempt_at: nextAttemptAt,
  }).eq("id", attempt.id);
  return { success: true, status: "failed", deliveryDeferred: true };
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );
  const body = await req.json().catch(() => ({})) as { action?: string; token?: string };

  if (body.action === "verify") {
    if (!body.token) return json({ error: "Verification token is required" }, 400);
    const tokenHash = await sha256(body.token);
    const { data: attempt } = await supabase
      .from("applicant_email_verifications")
      .select("id, user_id, email, status, expires_at")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    if (!attempt || attempt.status !== "sent") return json({ error: "This verification link is invalid or has already been used" }, 400);
    if (new Date(attempt.expires_at).getTime() <= Date.now()) {
      await supabase.from("applicant_email_verifications").update({ status: "expired" }).eq("id", attempt.id);
      return json({ error: "This verification link has expired" }, 410);
    }

    const { data: profile } = await supabase
      .from("applicant_profiles")
      .select("email")
      .eq("user_id", attempt.user_id)
      .maybeSingle();
    if (!profile || normalizeEmail(profile.email ?? "") !== normalizeEmail(attempt.email)) {
      return json({ error: "The account email has changed. Request a new verification message." }, 409);
    }

    const verifiedAt = new Date().toISOString();
    const { error: profileError } = await supabase.from("applicant_profiles").update({
      email_verified_at: verifiedAt,
      email_verified_email: normalizeEmail(attempt.email),
    }).eq("user_id", attempt.user_id);
    if (profileError) return json({ error: "Unable to update verification status" }, 500);

    await supabase.from("applicant_email_verifications").update({ status: "verified", verified_at: verifiedAt }).eq("id", attempt.id);
    return json({ success: true });
  }

  if (body.action === "retry") {
    const secret = req.headers.get("x-verification-retry-secret");
    if (!secret || secret !== Deno.env.get("VERIFICATION_RETRY_SECRET")) return json({ error: "Unauthorized" }, 401);
    const { data: pending } = await supabase
      .from("applicant_email_verifications")
      .select("id, user_id, email, attempt_count")
      .eq("status", "failed")
      .lt("attempt_count", MAX_ATTEMPTS)
      .lte("next_attempt_at", new Date().toISOString())
      .limit(25);
    const results = [];
    for (const attempt of pending ?? []) {
      results.push(await issueVerification(supabase, attempt.user_id, attempt.email, {
        enforceCooldown: false,
        retryOf: attempt.id,
        attemptCount: attempt.attempt_count + 1,
      }));
    }
    return json({ success: true, processed: results.length });
  }

  const authorization = req.headers.get("Authorization");
  if (!authorization) return json({ error: "Unauthorized" }, 401);
  const { data: { user }, error: userError } = await supabase.auth.getUser(authorization.replace(/^Bearer\s+/i, ""));
  if (userError || !user?.email) return json({ error: "Unauthorized" }, 401);

  const result = await issueVerification(supabase, user.id, user.email, { enforceCooldown: body.action === "resend" });
  if ("error" in result) {
    const status = typeof result.status === "number" ? result.status : 500;
    if (status === 429) {
      return json({
        success: false,
        status: "cooldown",
        error: result.error,
        retry_after: result.retryAfter,
      });
    }
    return json({ error: result.error, retry_after: result.retryAfter }, status);
  }
  return json(result);
};

serve(handler);
