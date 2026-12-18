#!/usr/bin/env node

const baseUrl = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = process.env.SUPABASE_ANON_KEY || '';
const retrySecret = process.env.VERIFICATION_RETRY_SECRET || '';

if (!baseUrl || !anonKey || !retrySecret) {
  console.error('SUPABASE_URL, SUPABASE_ANON_KEY, and VERIFICATION_RETRY_SECRET are required.');
  process.exit(1);
}

try {
  const response = await fetch(`${baseUrl}/functions/v1/applicant-email-verification`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
      'x-verification-retry-secret': retrySecret,
    },
    body: JSON.stringify({ action: 'retry' }),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Verification retry returned ${response.status}: ${body.slice(0, 200)}`);

  const result = body ? JSON.parse(body) : {};
  console.log(JSON.stringify({ success: true, processed: Number(result.processed ?? 0) }));
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
