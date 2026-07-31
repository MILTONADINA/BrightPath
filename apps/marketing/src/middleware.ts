import { NextResponse, type NextRequest } from 'next/server';
import { API_ORIGIN } from './lib/constants';

// Middleware-based CSP with per-request nonces (Q-12).
//
// Next.js emits inline <script> tags for hydration / __NEXT_DATA__ /
// flight payload. They cannot be dropped without breaking SSR, but
// they CAN be tagged with a CSP nonce — Next.js automatically uses
// the nonce when it sees `nonce-{value}` in the active CSP. This
// middleware:
//
//   1. Generates a unique nonce per request via Web Crypto.
//   2. Sets the nonce on a request header (`x-nonce`) so any
//      Server Component that needs to render a custom <script>
//      can read it via `headers()`.
//   3. Returns a `Content-Security-Policy` response header that
//      includes `nonce-{value}` on script-src plus `strict-dynamic`
//      so that scripts loaded by the trusted initial nonced script
//      inherit trust (covers Next.js's chunk loader).
//
// `vercel.json` no longer carries a CSP header — middleware is the
// single source of truth.
//
// Excluded paths (matcher below): /api/*, Next.js static asset
// pipelines, prefetch requests. CSP on prefetch responses can cause
// the browser to discard the cached HTML.

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  // Base64 without `+` `/` `=` so the nonce passes CSP grammar cleanly
  return btoa(String.fromCharCode(...bytes))
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function buildCsp(_nonce: string): string {
  // Next.js dev (Fast Refresh + the dev runtime) requires the 'unsafe-eval'
  // CSP source; production builds are fully compiled and never need it. So it
  // is added ONLY in development — production keeps the strict, eval-free CSP.
  // Without this, the dev console logs an "unsafe-eval missing" error on every
  // page even though production behaviour is unaffected.
  const devUnsafeEval =
    process.env.NODE_ENV !== 'production' ? " 'unsafe-eval'" : '';
  const directives = [
    `default-src 'self'`,
    // NOTE: a nonce + 'strict-dynamic' CSP only works when every page is
    // DYNAMICALLY rendered so Next.js can stamp the per-request nonce onto its
    // inline + chunk-loader <script> tags. The marketing pages are STATICALLY
    // generated (SSG) for SEO/speed, so their pre-built scripts carry no matching
    // nonce — under 'strict-dynamic' the browser then rejected Next's own inline
    // hydration scripts AND every /_next/static chunk, breaking interactivity.
    // For a public, no-auth static marketing site, 'self' + 'unsafe-inline' is the
    // correct, SSG-compatible posture (same trade-off documented for the portal).
    `script-src 'self' 'unsafe-inline'${devUnsafeEval} https://cdn.jsdelivr.net https://www.google.com https://www.gstatic.com`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
    `img-src 'self' data: https: blob:`,
    `font-src 'self' https://fonts.gstatic.com data:`,
    `connect-src 'self' ${API_ORIGIN}`,
    `frame-src 'self' https://www.youtube.com https://player.vimeo.com https://www.google.com`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self' https://bright-path-ten.vercel.app`,
    `object-src 'none'`,
    `upgrade-insecure-requests`,
  ];
  return directives.join('; ');
}

export function middleware(request: NextRequest) {
  const nonce = generateNonce();
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  return response;
}

export const config = {
  matcher: [
    {
      source: '/((?!api|_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
