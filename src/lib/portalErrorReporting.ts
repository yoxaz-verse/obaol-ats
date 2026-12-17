import { supabase } from '@/integrations/supabase/client';

export interface PortalErrorReport {
  reference: string;
  route: string;
  message: string;
  stack?: string;
  componentStack?: string;
}

export async function reportPortalError(report: PortalErrorReport): Promise<void> {
  try {
    const { error } = await supabase.functions.invoke('report-portal-error', {
      body: {
        ...report,
        route: report.route.split(/[?#]/)[0],
        buildId: import.meta.env.VITE_APP_VERSION ?? 'unknown',
        browser: navigator.userAgent,
      },
    });
    if (error) throw error;
  } catch (error) {
    // Reporting must never replace or amplify the original portal failure.
    console.warn('Portal error telemetry unavailable', error);
  }
}
