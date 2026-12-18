#!/usr/bin/env node

const baseUrl = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const applicantToken = process.env.APPLICANT_ACCESS_TOKEN || '';
const origin = process.env.APP_ORIGIN || 'https://hiring.obaol.com';

if (!baseUrl || !anonKey) {
  console.error('Set SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY).');
  process.exit(1);
}

const endpoint = `${baseUrl}/functions/v1/applicant-email-verification`;

async function request(label, options, expectedStatuses) {
  const response = await fetch(endpoint, options);
  const body = await response.text();
  const summary = {
    check: label,
    status: response.status,
    allowOrigin: response.headers.get('access-control-allow-origin'),
    allowMethods: response.headers.get('access-control-allow-methods'),
    body: body.slice(0, 300),
  };
  console.log(JSON.stringify(summary));

  if (!expectedStatuses.includes(response.status)) {
    throw new Error(`${label} returned ${response.status}; expected ${expectedStatuses.join(' or ')}`);
  }
  if (label === 'preflight' && !summary.allowOrigin) {
    throw new Error('Preflight response is missing Access-Control-Allow-Origin');
  }
  return body ? JSON.parse(body) : {};
}

try {
  await request('preflight', {
    method: 'OPTIONS',
    headers: {
      Origin: origin,
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization, apikey, content-type',
    },
  }, [200, 204]);

  await request('unauthenticated', {
    method: 'POST',
    headers: {
      Origin: origin,
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action: 'resend' }),
  }, [401]);

  if (applicantToken) {
    const result = await request('authenticated resend', {
      method: 'POST',
      headers: {
        Origin: origin,
        apikey: anonKey,
        Authorization: `Bearer ${applicantToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'resend' }),
    }, [200]);
    if (!['sent', 'deferred', 'cooldown'].includes(result.status)) {
      throw new Error(`Authenticated resend returned unexpected status: ${String(result.status)}`);
    }
  } else {
    console.log('Authenticated resend skipped: APPLICANT_ACCESS_TOKEN is not set.');
  }

  console.log('Applicant verification deployment checks passed.');
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
