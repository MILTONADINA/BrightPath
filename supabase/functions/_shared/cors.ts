const ALLOWED_ORIGINS = [
  'https://bright-path-ten.vercel.app',
  'https://marketing-plum-sigma.vercel.app',
  'http://localhost:8080',
  'http://localhost:3000',
];

export const corsHeaders = (origin?: string | null) => {
  // Exact origin match (trailing slashes stripped) — mirrors resolveCorsOrigin
  // in backend/src/serverless.ts. A prefix match (startsWith) would echo
  // look-alike origins such as https://bright-path-ten.vercel.app.evil.com
  // (CWE-942), so we compare the normalized origin against the allowlist.
  const allowed =
    origin && ALLOWED_ORIGINS.includes(origin.replace(/\/+$/, ''))
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-idempotency-key',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, PUT, DELETE, PATCH',
  };
};

export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req.headers.get('origin')) });
  }
  return null;
}
