import { NextResponse, type NextRequest } from 'next/server';
import { API_ORIGIN, PORTAL_ORIGIN } from './lib/constants';
import { buildContentSecurityPolicy, createContentSecurityPolicyNonce } from './lib/security';

export function proxy(request: NextRequest) {
  const nonce = createContentSecurityPolicyNonce();
  const csp = buildContentSecurityPolicy({
    apiOrigin: API_ORIGIN,
    portalOrigin: PORTAL_ORIGIN,
    isDevelopment: process.env.NODE_ENV !== 'production',
    nonce,
  });

  // Next.js reads the request CSP and x-nonce while dynamically rendering and
  // applies the nonce to its framework/page scripts. The response receives the
  // same policy; generating two values would block hydration.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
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
