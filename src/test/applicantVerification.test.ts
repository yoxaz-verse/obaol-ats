import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createApplicantSupportReference,
  getVerificationResendLabel,
  isApplicantEmailVerified,
} from '@/lib/applicantVerification';

describe('applicant verification helpers', () => {
  beforeEach(() => {
    vi.spyOn(crypto, 'randomUUID').mockReturnValue('12345678-1234-1234-1234-123456789abc');
  });

  it('does not gate unconfirmed applicants behind a verified state', () => {
    expect(isApplicantEmailVerified({ email_confirmed_at: null })).toBe(false);
    expect(isApplicantEmailVerified({ email_confirmed_at: '2026-12-16T12:00:00Z' })).toBe(true);
  });

  it('creates a short traceable support reference', () => {
    expect(createApplicantSupportReference()).toBe('AP-12345678');
  });

  it('shows the resend cooldown without changing the available action', () => {
    expect(getVerificationResendLabel(42)).toBe('Resend in 42s');
    expect(getVerificationResendLabel(0)).toBe('Resend verification');
  });
});
