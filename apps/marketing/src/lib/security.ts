interface ContentSecurityPolicyOptions {
  apiOrigin: string;
  portalOrigin: string;
  isDevelopment: boolean;
  nonce: string;
}

const CSP_NONCE_PATTERN = /^[a-f0-9]{32}$/;

export function createContentSecurityPolicyNonce(
  randomUuid: () => string = () => crypto.randomUUID(),
): string {
  const nonce = randomUuid().replaceAll('-', '').toLowerCase();
  if (!CSP_NONCE_PATTERN.test(nonce)) {
    throw new Error('CSP nonce source did not produce a 128-bit UUID value');
  }
  return nonce;
}

export function buildContentSecurityPolicy({
  apiOrigin,
  portalOrigin,
  isDevelopment,
  nonce,
}: ContentSecurityPolicyOptions): string {
  if (!CSP_NONCE_PATTERN.test(nonce)) {
    throw new Error('CSP nonce must be exactly 32 lowercase hexadecimal characters');
  }
  const devUnsafeEval = isDevelopment ? " 'unsafe-eval'" : '';
  const directives = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${devUnsafeEval} https://cdn.jsdelivr.net https://www.google.com https://www.gstatic.com`,
    `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
    `img-src 'self' data: https: blob:`,
    `font-src 'self' https://fonts.gstatic.com data:`,
    `connect-src 'self' ${apiOrigin}`,
    `frame-src 'self' https://www.youtube.com https://player.vimeo.com https://www.google.com`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self' ${portalOrigin} ${apiOrigin}`,
    `object-src 'none'`,
    `upgrade-insecure-requests`,
  ];

  return directives.join('; ');
}
