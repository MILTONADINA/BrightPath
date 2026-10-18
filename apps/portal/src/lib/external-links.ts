/**
 * External documentation and integration links
 * Centralized for easy updates and environment-specific overrides
 */

export const EXTERNAL_LINKS = {
  // Integration providers
  safaricom: {
    developer: 'https://developer.safaricom.co.ke/',
    docs: 'https://developer.safaricom.co.ke/Documentation',
  },
  africastalking: {
    dashboard: 'https://account.africastalking.com/',
    docs: 'https://developers.africastalking.com/',
  },
  whatsapp: {
    business: 'https://business.facebook.com/wa/manage/home/',
    docs: 'https://developers.facebook.com/docs/whatsapp/',
  },

  // Monitoring providers
  sentry: 'https://sentry.io',
  logrocket: 'https://logrocket.com',
  datadog: 'https://www.datadoghq.com',
  bugsnag: 'https://www.bugsnag.com',

  // Documentation
  troubleshooting: 'https://github.com/MILTONADINA/BrightPath/wiki/Troubleshooting',
  security: 'https://github.com/MILTONADINA/BrightPath/wiki/Security',

  // Support
  support: 'mailto:support@brightpath.app',
  feedback: 'mailto:feedback@brightpath.app',
} as const;

export type ExternalLinkCategory = keyof typeof EXTERNAL_LINKS;

/**
 * Get external link by category and key
 */
export function getExternalLink(category: ExternalLinkCategory, key?: string): string {
  const links = EXTERNAL_LINKS[category];
  if (typeof links === 'string') {
    return links;
  }
  // links is now Record<string, string>
  return key && typeof links === 'object' && key in links ? links[key as keyof typeof links] : '';
}
