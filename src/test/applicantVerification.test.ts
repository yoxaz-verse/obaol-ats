import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createApplicantSupportReference,
  getVerificationRequestErrorMessage,
  getVerificationResendLabel,
  isApplicantEmailVerified,
  parseApplicantVerificationResponse,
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

  it('maps verification delivery responses to truthful UI states', () => {
    expect(parseApplicantVerificationResponse({ status: 'sent' })).toEqual({ status: 'sent' });
    expect(parseApplicantVerificationResponse({ status: 'failed', deliveryDeferred: true })).toEqual({ status: 'deferred' });
    expect(parseApplicantVerificationResponse({ status: 'cooldown', retry_after: 17.2 })).toEqual({
      status: 'cooldown',
      retryAfter: 18,
    });
  });

  it('rejects unknown verification service responses', () => {
    expect(() => parseApplicantVerificationResponse({ success: true })).toThrow('unexpected response');
  });

  it('turns transport and session failures into actionable messages', () => {
    expect(getVerificationRequestErrorMessage(new Error('Failed to send a request to the Edge Function')))
      .toContain('could not be reached');
    expect(getVerificationRequestErrorMessage(new Error('Invalid JWT')))
      .toContain('Sign in again');
  });
});
