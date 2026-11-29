import { describe, it, expect } from 'vitest';
import {
  isApplicantUser,
  isStaffUser,
  isInternalStaffRole,
  isPendingStaffApproval,
  staffEmailRedirectUrl,
  getApplicantRouteState,
} from '@/lib/publicRoutes';

describe('staffEmailRedirectUrl', () => {
  it('returns the deployed origin with the staff verification route', () => {
    expect(staffEmailRedirectUrl('https://hiring.obaol.com')).toBe(
      'https://hiring.obaol.com/auth?verified=1',
    );
  });

  it('normalizes an origin with a trailing slash', () => {
    expect(staffEmailRedirectUrl('http://localhost:5173/')).toBe(
      'http://localhost:5173/auth?verified=1',
    );
  });
});

describe('applicant route state', () => {
  const base = {
    identityPending: false,
    hasUser: true,
    isStaff: false,
    isApplicant: true,
    hasApplicantMetadata: true,
  };

  it('renders an authenticated applicant', () => {
    expect(getApplicantRouteState(base)).toBe('render');
  });

  it('allows applicant metadata through when profile loading failed', () => {
    expect(getApplicantRouteState({
      ...base,
      isApplicant: false,
      hasApplicantMetadata: true,
    })).toBe('render');
  });

  it('keeps unresolved identity in a visible loading state', () => {
    expect(getApplicantRouteState({ ...base, identityPending: true })).toBe('loading');
  });

  it('routes unauthenticated, staff, and unclassified accounts explicitly', () => {
    expect(getApplicantRouteState({ ...base, hasUser: false })).toBe('login');
    expect(getApplicantRouteState({ ...base, isStaff: true })).toBe('staff');
    expect(getApplicantRouteState({
      ...base,
      isApplicant: false,
      hasApplicantMetadata: false,
    })).toBe('pending-approval');
  });
});

describe('staff vs applicant identity', () => {
  it('treats interviewer with applicant_profiles as staff, not applicant', () => {
    expect(isApplicantUser('interviewer', true)).toBe(false);
    expect(isStaffUser('interviewer', true)).toBe(true);
  });

  it('treats applicant-only accounts as applicants', () => {
    expect(isApplicantUser(null, true)).toBe(true);
    expect(isStaffUser(null, true)).toBe(false);
  });

  it('keeps elevated staff as staff even with applicant profile', () => {
    expect(isApplicantUser('admin', true)).toBe(false);
    expect(isApplicantUser('hr', true)).toBe(false);
    expect(isApplicantUser('recruiter', true)).toBe(false);
    expect(isStaffUser('recruiter', true)).toBe(true);
  });

  it('recognizes all internal staff roles', () => {
    expect(isInternalStaffRole('interviewer')).toBe(true);
    expect(isInternalStaffRole('applicant')).toBe(false);
  });

  it('recognizes a resolved staff signup that is waiting for a role', () => {
    expect(isPendingStaffApproval(true, true, false, false, {})).toBe(true);
    expect(isPendingStaffApproval(true, false, false, false, {})).toBe(false);
    expect(isPendingStaffApproval(true, true, true, false, {})).toBe(false);
    expect(isPendingStaffApproval(true, true, false, true, {})).toBe(false);
    expect(isPendingStaffApproval(true, true, false, false, { portal: 'applicant' })).toBe(false);
  });
});
