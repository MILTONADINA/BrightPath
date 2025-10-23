import React from 'react';
import { securityHeaders } from '@/lib/security-headers';

/**
 * Inject security headers as meta tags for client-side enforcement
 * Note: Server-side headers (via Vite/Nginx) are preferred but this provides defense-in-depth
 */
export function useSecurityHeaders() {
  React.useEffect(() => {
    // Inject CSP meta tag (relaxed in dev/sandbox for Lovable iframe)
    const cspMeta = document.createElement('meta');
    cspMeta.httpEquiv = 'Content-Security-Policy';
    cspMeta.content = securityHeaders['Content-Security-Policy'];
    document.head.appendChild(cspMeta);

    // Inject other security headers as meta tags (where supported)
    const referrerMeta = document.createElement('meta');
    referrerMeta.name = 'referrer';
    referrerMeta.content = securityHeaders['Referrer-Policy'];
    document.head.appendChild(referrerMeta);

    return () => {
      document.head.removeChild(cspMeta);
      document.head.removeChild(referrerMeta);
    };
  }, []);
}
