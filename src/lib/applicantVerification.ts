export function isApplicantEmailVerified(user: { email_confirmed_at?: string | null } | null): boolean {
  return Boolean(user?.email_confirmed_at);
}

export function createApplicantSupportReference(): string {
  return `AP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export function getVerificationResendLabel(cooldownSeconds: number): string {
  return cooldownSeconds > 0 ? `Resend in ${cooldownSeconds}s` : 'Resend verification';
}

export type ApplicantVerificationRequestStatus = 'sent' | 'deferred' | 'cooldown';

export interface ApplicantVerificationRequestResult {
  status: ApplicantVerificationRequestStatus;
  retryAfter?: number;
}

export function parseApplicantVerificationResponse(data: unknown): ApplicantVerificationRequestResult {
  const payload = data && typeof data === 'object'
    ? data as Record<string, unknown>
    : {};
  const status = payload.status;

  if (status === 'sent') return { status };
  if (status === 'failed' || status === 'deferred') return { status: 'deferred' };
  if (status === 'cooldown') {
    const retryAfter = Number(payload.retry_after);
    return {
      status,
      retryAfter: Number.isFinite(retryAfter) && retryAfter > 0 ? Math.ceil(retryAfter) : 60,
    };
  }

  throw new Error('The verification service returned an unexpected response. Please try again.');
}

export function getVerificationRequestErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  if (/failed to send a request|fetch|network/i.test(message)) {
    return 'The verification service could not be reached. Please try again shortly.';
  }
  if (/unauthorized|jwt|session/i.test(message)) {
    return 'Your session has expired. Sign in again before requesting verification.';
  }
  return message || 'The verification email could not be requested. Please try again.';
}
