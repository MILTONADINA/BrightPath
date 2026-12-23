// INV-VERIFY-024-CLASS: Enumerates every backend configuration consumer and production source for the one INV-TRUTH-247 rule of no built-in stand-in.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * INV-TRUTH-247: the settings these files consume have no compiled-in stand-in.
 * Sandbox provider hosts are absent from the list on purpose: they are selected
 * only by an explicit `sandbox` declaration.
 */
const FILES = [
  'analytics/insights-gemini.service.ts',
  'analytics/insights.service.ts',
  'app-setup.ts',
  'app-version/app-version.helpers.ts',
  'auth/auth.module.ts',
  'auth/bff-web-session.runtime.ts',
  'auth/passkey-config.helper.ts',
  'auth/provider-internal-transport.helper.ts',
  'auth/signup-intents.service.ts',
  'communication/email/email-sender.service.ts',
  'communication/email/system-email/resolvers/onboarding-verification-code.provider.ts',
  'communication/email/system-email/resolvers/signup-resume-link.provider.ts',
  'communication/email/system-email/resolvers/signup-resume-link.template.ts',
  'communication/email/system-email/resolvers/signup-verification-code.provider.ts',
  'communication/sms/sms-provider-adapter.ts',
  'communication/sms/sms-sender-dispatch.helper.ts',
  'finance/finance-reminder-delivery.helper.ts',
  'finance/payment-provider-query-http.helper.ts',
  'finance/payment-provider-query.service.ts',
  'financial/financial-mpesa-status.service.ts',
  'onboarding/invitation-reissue-delivery.helper.ts',
  'onboarding/onboarding.service.ts',
  'search/search.service.ts',
  'server-runtime.helper.ts',
  'serverless.ts',
  'supabase/supabase.service.ts',
];

const STAND_INS = [
  'bright-path-ten',
  'brightpath-backend-delta',
  'marketing-plum-sigma',
  'play.google.com',
  'apps.microsoft.com',
  'no-reply@brightpath',
  'noreply@brightpath',
  '174379',
  'localhost:7700',
  '127.0.0.1:54321',
  'VITE_SUPABASE',
  'DEFAULT_PORTAL_BASE_URL',
  'miltons-projects',
];

const read = (file: string) => readFileSync(join(__dirname, file), 'utf8');

function productSources(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return productSources(path);
    return /(?<!\.spec|\.test|\.d)\.ts$/.test(entry.name) ? [path] : [];
  });
}

it('keeps no built-in stand-in for a deployment setting', () => {
  const found = FILES.flatMap((file) => {
    const source = read(file);
    return STAND_INS.filter((value) => source.includes(value)).map(
      (value) => `${file}: ${value}`,
    );
  });
  expect(found).toEqual([]);
  // app-setup keeps its local CORS list behind the explicit development flag;
  // a relying party must never be given a local origin it was not told about.
  expect(read('auth/passkey-config.helper.ts')).not.toMatch(/localhost:\d/);
});

it('leaves no product consumer of the built-in portal address', () => {
  const consumers = productSources(__dirname)
    .filter((path) =>
      readFileSync(path, 'utf8').includes('DEFAULT_PORTAL_BASE'),
    )
    .map((path) => relative(__dirname, path));
  expect(consumers).toEqual([]);
});
