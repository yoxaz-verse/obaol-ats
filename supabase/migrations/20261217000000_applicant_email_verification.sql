-- Optional OBAOL-owned email verification. Applicant login remains available regardless
-- of delivery or verification state; these records drive trust, audit, and resend UX.

ALTER TABLE public.applicant_profiles
  ADD COLUMN IF NOT EXISTS email_verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS email_verified_email text;

CREATE TABLE IF NOT EXISTS public.applicant_email_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'sent', 'failed', 'verified', 'expired', 'replaced')),
  attempt_count integer NOT NULL DEFAULT 0,
  last_error text,
  provider_message_id text,
  expires_at timestamptz NOT NULL,
  next_attempt_at timestamptz,
  sent_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS applicant_email_verifications_user_created_idx
  ON public.applicant_email_verifications (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS applicant_email_verifications_retry_idx
  ON public.applicant_email_verifications (next_attempt_at)
  WHERE status = 'failed' AND attempt_count < 4;

ALTER TABLE public.applicant_email_verifications ENABLE ROW LEVEL SECURITY;

-- Tokens and delivery state are service-role only. Applicants receive status through the
-- verification Edge Function, which derives identity from the authenticated JWT.
REVOKE ALL ON public.applicant_email_verifications FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.touch_applicant_email_verification_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS applicant_email_verification_updated_at
  ON public.applicant_email_verifications;
CREATE TRIGGER applicant_email_verification_updated_at
BEFORE UPDATE ON public.applicant_email_verifications
FOR EACH ROW EXECUTE FUNCTION public.touch_applicant_email_verification_updated_at();
