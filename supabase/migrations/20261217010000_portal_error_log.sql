CREATE TABLE IF NOT EXISTS public.portal_error_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE CHECK (reference ~ '^AP-[A-Z0-9]{8}$'),
  route text NOT NULL,
  message text NOT NULL,
  stack text,
  component_stack text,
  build_id text,
  browser text,
  client_fingerprint text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS portal_error_log_created_at_idx
  ON public.portal_error_log (created_at DESC);
CREATE INDEX IF NOT EXISTS portal_error_log_fingerprint_created_idx
  ON public.portal_error_log (client_fingerprint, created_at DESC);

ALTER TABLE public.portal_error_log ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.portal_error_log FROM anon, authenticated;

-- Admins can search support references. Browser inserts go through the validating Edge Function.
CREATE POLICY "Admins can read portal error logs"
ON public.portal_error_log FOR SELECT
TO authenticated
USING (public.is_admin_or_hr(auth.uid()));

-- Keep diagnostics for 30 days. Deployments may schedule this function daily.
CREATE OR REPLACE FUNCTION public.delete_expired_portal_error_logs()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  deleted_count integer;
BEGIN
  DELETE FROM public.portal_error_log
  WHERE created_at < now() - interval '30 days';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_expired_portal_error_logs() FROM PUBLIC;
