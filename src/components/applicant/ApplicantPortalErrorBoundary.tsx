import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { AlertTriangle, LogOut, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useApplicantAuth } from '@/hooks/useApplicantAuth';

interface BoundaryProps {
  children: ReactNode;
  onSignOut: () => Promise<void>;
}

interface BoundaryState {
  error: Error | null;
}

class ApplicantPortalErrorBoundaryImpl extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Applicant portal render failed:', error, info.componentStack);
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
            <div className="mt-6 flex flex-col gap-2 sm:flex-row">
              <Button onClick={() => window.location.reload()}>
                <RefreshCw className="mr-2 h-4 w-4" />
                Reload page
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
  const { signOut } = useApplicantAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate('/applicant/login', { replace: true });
  };

  return (
    <ApplicantPortalErrorBoundaryImpl
      key={`${location.pathname}${location.search}`}
      onSignOut={handleSignOut}
    >
      {children}
    </ApplicantPortalErrorBoundaryImpl>
  );
}
