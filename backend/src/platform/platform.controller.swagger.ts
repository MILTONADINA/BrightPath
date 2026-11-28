/** Swagger decorator arguments for PlatformController (moved verbatim to keep the controller under its cap). */
export const STRIPE_SETTINGS_OPERATION = {
  summary:
    'Get the platform SaaS-subscription Stripe publishable key (safe to expose)',
};

export const INTEGRATION_HEALTH_OPERATION = {
  summary: 'Probe third-party integration health (real signals only)',
};

export const TEST_WEBHOOK_OPERATION = {
  summary:
    'Send a real signed test payload to a configured webhook and return its true status',
};
