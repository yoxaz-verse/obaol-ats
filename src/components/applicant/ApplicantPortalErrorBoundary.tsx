import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useApplicantAuth } from '@/hooks/useApplicantAuth';
import { createApplicantSupportReference } from '@/lib/applicantVerification';
import { reportPortalError } from '@/lib/portalErrorReporting';

interface BoundaryProps {
  children: ReactNode;
  onSignOut: () => Promise<void>;
  onRetry: () => Promise<void>;
}

interface BoundaryState {
  error: Error | null;
  reference: string | null;
}

class ApplicantPortalErrorBoundaryImpl extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, reference: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error, reference: createApplicantSupportReference() };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Applicant portal render failed:', {
      reference: this.state.reference,
      error,
      componentStack: info.componentStack,
    });
    if (this.state.reference) {
      void reportPortalError({
        reference: this.state.reference,
        route: window.location.pathname,
        message: error.message,
        stack: error.stack,
        componentStack: info.componentStack ?? undefined,
      });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <main className="min-h-screen bg-background px-4 py-12">
        <Card className="mx-auto max-w-lg border-destructive/40" role="alert">
          <CardHeader>
            <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <CardTitle>We couldn&apos;t display the applicant portal</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Your account is still signed in. Reload the page to try again, or sign out and start a new session.
            </p>
            <p className="mt-3 text-xs text-muted-foreground">
              Support reference: <span className="font-mono font-medium">{this.state.reference}</span>
            </p>
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => void this.props.onRetry().then(() => this.setState({ error: null, reference: null }))}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Retry
              </Button>
              <Button variant="outline" onClick={() => void this.props.onSignOut()}>
                <LogOut className="mr-2 h-4 w-4" />
                Sign out
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    );
  }
}

export function ApplicantPortalErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { signOut, retryProfile } = useApplicantAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate('/applicant/login', { replace: true });
  };

  return (
    <ApplicantPortalErrorBoundaryImpl
      key={`${location.pathname}${location.search}`}
      onSignOut={handleSignOut}
      onRetry={retryProfile}
    >
      {children}
    </ApplicantPortalErrorBoundaryImpl>
  );
}
