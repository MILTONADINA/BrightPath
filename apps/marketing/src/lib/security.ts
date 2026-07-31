interface ContentSecurityPolicyOptions {
  apiOrigin: string;
  portalOrigin: string;
  isDevelopment: boolean;
}

export function buildContentSecurityPolicy({
  apiOrigin,
  portalOrigin,
  isDevelopment,
}: ContentSecurityPolicyOptions): string {
  const devUnsafeEval = isDevelopment ? " 'unsafe-eval'" : '';
  const directives = [
    `default-src 'self'`,
    `script-src 'self' 'unsafe-inline'${devUnsafeEval} https://cdn.jsdelivr.net https://www.google.com https://www.gstatic.com`,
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
