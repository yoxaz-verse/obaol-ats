import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/hooks/useApplicantAuth', () => ({
  useApplicantAuth: () => ({
    user: { id: 'applicant-1', email: 'applicant@example.test' },
    profile: null,
    updateProfile: vi.fn(),
  }),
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
});
