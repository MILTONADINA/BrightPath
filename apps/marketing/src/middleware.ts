import { NextResponse, type NextRequest } from 'next/server';
import { API_ORIGIN, PORTAL_ORIGIN } from './lib/constants';
import { buildContentSecurityPolicy } from './lib/security';

export function middleware(_request: NextRequest) {
  const csp = buildContentSecurityPolicy({
    apiOrigin: API_ORIGIN,
    portalOrigin: PORTAL_ORIGIN,
    isDevelopment: process.env.NODE_ENV !== 'production',
  });
  const response = NextResponse.next();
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
