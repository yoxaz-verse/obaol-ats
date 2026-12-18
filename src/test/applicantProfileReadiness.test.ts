import { describe, expect, it } from 'vitest';
import {
  getApplicationReadiness,
  isProfileIncomplete,
  validateApplicantProfileSave,
  type ApplicantProfileData,
} from '@/lib/applicantProfile';

const readyProfile: ApplicantProfileData = {
  full_name: 'Ada Lovelace',
  first_name: 'Ada',
  last_name: 'Lovelace',
  phone: '+91 98765 43210',
  linkedin_url: null,
  resume_url: 'ada-resume.pdf',
  work_experience: null,
  education: null,
  dob_documented: '1815-12-10',
  dob_actual: '1815-12-10',
  gender: 'female',
  marital_status: 'married',
  blood_group: null,
  sensitive_data_consent_at: '2026-12-18T00:00:00.000Z',
};

describe('applicant application readiness', () => {
  it('allows applicants without LinkedIn, blood group, education, or work experience to apply', () => {
    const readiness = getApplicationReadiness(readyProfile);

    expect(readiness.isComplete).toBe(true);
    expect(readiness.percent).toBe(100);
    expect(readiness.missingItems).toEqual([]);
    expect(isProfileIncomplete(readyProfile)).toBe(false);
  });

  it('reports exact missing requirements with form anchors', () => {
    const readiness = getApplicationReadiness({
      ...readyProfile,
      phone: '   ',
      dob_actual: null,
      sensitive_data_consent_at: null,
    });

    expect(readiness.missingCount).toBe(3);
    expect(readiness.missingItems.map((item) => item.key)).toEqual([
      'phone',
      'dob_actual',
      'consent',
    ]);
    expect(readiness.missingItems.map((item) => item.fieldId)).toEqual([
      'profile_phone',
      'profile_dob_actual',
      'profile_sensitive_data_consent',
    ]);
  });

  it('allows partial saves and validates LinkedIn only when supplied', () => {
    const partial = {
      first_name: '',
      last_name: '',
      phone: '+91 98765 43210',
      dob_actual: '',
      dob_documented: '',
      gender: '',
      marital_status: '',
      blood_group: '',
      linkedin_url: '',
    };

    expect(validateApplicantProfileSave(partial)).toEqual({ valid: true });
    expect(validateApplicantProfileSave({ ...partial, linkedin_url: 'https://example.com/profile' })).toMatchObject({
      valid: false,
      title: 'Invalid LinkedIn URL',
    });
  });
});
