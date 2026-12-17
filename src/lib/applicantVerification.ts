export function isApplicantEmailVerified(user: { email_confirmed_at?: string | null } | null): boolean {
  return Boolean(user?.email_confirmed_at);
}

export function createApplicantSupportReference(): string {
  return `AP-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

export function getVerificationResendLabel(cooldownSeconds: number): string {
  return cooldownSeconds > 0 ? `Resend in ${cooldownSeconds}s` : 'Resend verification';
}
