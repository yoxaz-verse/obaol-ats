import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mockUseApplicantAuth = vi.fn(() => ({
  user: { id: 'applicant-1', email: 'applicant@example.test' },
  profile: null as Record<string, unknown> | null,
  updateProfile: vi.fn(),
}));

vi.mock('@/hooks/useApplicantAuth', () => ({
  useApplicantAuth: () => mockUseApplicantAuth(),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    storage: { from: vi.fn(() => ({ upload: vi.fn(), getPublicUrl: vi.fn() })) },
    functions: { invoke: vi.fn() },
  },
}));

vi.mock('@/hooks/useApplicantPortal', () => ({
  useApplicantUpdateProfile: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useSystemConfig', () => ({
  useComplianceSettings: () => ({ compliance: {} }),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { ApplicantProfileModal } from '@/components/applicant/ApplicantProfileModal';

describe('ApplicantProfileModal', () => {
  afterEach(() => {
    mockUseApplicantAuth.mockReturnValue({
      user: { id: 'applicant-1', email: 'applicant@example.test' },
      profile: null,
      updateProfile: vi.fn(),
    });
  });

  it('renders the avatar upload control without a missing component reference', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ApplicantProfileModal open onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    );
    expect(screen.getByRole('button', { name: 'Change profile photo' })).toBeInTheDocument();
  });

  it('shows missing application requirements and marks LinkedIn as optional', () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ApplicantProfileModal open focusMissingOnOpen onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    );

    expect(screen.getByText('8 requirements left before you can apply')).toBeInTheDocument();
    expect(screen.getByText(/LinkedIn URL/)).toHaveTextContent('(optional)');
    expect(screen.getByText(/Blood Group/)).toHaveTextContent('(optional)');
    expect(screen.getByLabelText('Date of Birth (actual) *')).toBeInTheDocument();
  });

  it('does not steal focus from Middle Name after opening with focusMissingOnOpen', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    mockUseApplicantAuth.mockReturnValue({
      user: { id: 'applicant-1', email: 'applicant@example.test' },
      profile: {
        id: 'profile-1',
        user_id: 'applicant-1',
        email: 'applicant@example.test',
        full_name: 'Jacob Joy',
        first_name: 'Jacob',
        middle_name: null,
        last_name: 'Joy',
        phone: null,
        emergency_phone: null,
        linkedin_url: null,
        resume_url: 'resume.pdf',
        avatar_url: null,
        dob_actual: '2001-01-01',
        dob_documented: '2001-01-01',
        gender: 'male',
        marital_status: 'single',
        blood_group: 'A-',
        work_experience: [],
        education: [],
        skills: [],
        notification_prefs: null,
        documents: [],
        sensitive_data_consent_at: '2026-12-18T11:14:11Z',
        sensitive_data_consent_source: 'applicant_profile_modal',
        email_verified_at: null,
        email_verified_email: null,
        created_at: '2026-12-18T00:00:00Z',
        updated_at: '2026-12-18T00:00:00Z',
      },
      updateProfile: vi.fn(),
    });

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <ApplicantProfileModal open focusMissingOnOpen onOpenChange={vi.fn()} />
      </QueryClientProvider>,
    );

    const phoneInput = screen.getByLabelText('Phone Number *');
    await waitFor(() => {
      expect(phoneInput).toHaveFocus();
    });

    const middleNameInput = screen.getByLabelText('Middle Name');
    middleNameInput.focus();
    expect(middleNameInput).toHaveFocus();

    fireEvent.change(middleNameInput, { target: { value: 'A' } });
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
    expect(middleNameInput).toHaveFocus();

    fireEvent.change(middleNameInput, { target: { value: 'Alwin' } });
    await new Promise((resolve) => window.requestAnimationFrame(() => resolve(undefined)));
    expect(middleNameInput).toHaveFocus();
    expect(middleNameInput).toHaveValue('Alwin');
  });
});
