import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { CheckCircle2, Loader2, MailWarning } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ApplicantPortalHeader } from '@/components/CompanyLogo';
import { supabase } from '@/integrations/supabase/client';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useApplicantAuth } from '@/hooks/useApplicantAuth';

type VerificationState = 'loading' | 'success' | 'error';

export default function ApplicantVerifyEmail() {
  usePageTitle('Verify Email | OBAOL');
  const [searchParams] = useSearchParams();
  const { ensureProfile } = useApplicantAuth();
  const ensureProfileRef = useRef(ensureProfile);
  ensureProfileRef.current = ensureProfile;
  const token = searchParams.get('token');
  const [state, setState] = useState<VerificationState>('loading');
  const [message, setMessage] = useState('Verifying your email address…');

  useEffect(() => {
    if (!token) {
      setState('error');
      setMessage('This verification link is incomplete. Request a new message from the applicant portal.');
      return;
    }

    void supabase.functions.invoke('applicant-email-verification', {
      body: { action: 'verify', token },
    }).then(({ error }) => {
      if (error) {
        setState('error');
        setMessage('This verification link is invalid, expired, or has already been used.');
        return;
      }
      void ensureProfileRef.current().finally(() => {
        setState('success');
        setMessage('Your email address is verified. You can return to the applicant portal.');
      });
    });
  }, [token]);

  return (
    <div className="min-h-screen bg-background">
      <ApplicantPortalHeader homeHref="/careers" />
      <main className="px-4 py-16">
        <Card className="mx-auto max-w-lg">
          <CardHeader className="items-center text-center">
            {state === 'loading' && <Loader2 className="h-10 w-10 animate-spin text-primary" />}
            {state === 'success' && <CheckCircle2 className="h-10 w-10 text-green-600" />}
            {state === 'error' && <MailWarning className="h-10 w-10 text-amber-600" />}
            <CardTitle>
              {state === 'loading' ? 'Verifying email' : state === 'success' ? 'Email verified' : 'Verification link unavailable'}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6 text-center">
            <p className="text-muted-foreground">{message}</p>
            {state !== 'loading' && (
              <Button asChild>
                <Link to="/applicant/dashboard">Open applicant portal</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
