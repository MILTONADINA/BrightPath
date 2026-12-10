import { createHash } from 'node:crypto';
import type { ReleaseAuthorityBootSource } from '../../../release-authority/release-authority-gate.helper';
import { verifyInstalledBootPolicy } from '../../../release-authority/installed-boot-policy.helper';
import { practiceStackFindings, practiceStackMarked } from '../../../release-authority/practice-release-stack.helper';

export type MailEnvironment = Readonly<Record<string, string | undefined>>;
export const SYSTEM_EMAIL_ENDPOINT_ENV = 'SYSTEM_EMAIL_TRANSPORT_ENDPOINT';
export const SYSTEM_EMAIL_PRODUCTION_ENDPOINT = 'https://api.resend.com/emails';

/** Marker alone is never sufficient; the installed policy must be verified and
 * practice throughout, with the exact SELF_HOSTED practice target. */
export function verifiedPracticeMailRuntime(
  boot: ReleaseAuthorityBootSource | undefined,
  env: MailEnvironment,
): boolean {
  if (!boot || !practiceStackMarked(env)) return false;
  const verdict = verifyInstalledBootPolicy(boot.policy_bytes, boot.anchor_digest, boot.observation);
  return verdict.ok && practiceStackFindings(verdict.policy, boot.target, env).length === 0;
}

export function systemEmailEndpoint(env: MailEnvironment, practice = false): string | null {
  const endpoint = env.SYSTEM_EMAIL_TRANSPORT_ENDPOINT ?? SYSTEM_EMAIL_PRODUCTION_ENDPOINT;
  if (endpoint === SYSTEM_EMAIL_PRODUCTION_ENDPOINT) return endpoint;
  if (!practice) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== 'http:' || !['127.0.0.1', 'mailbox'].includes(url.hostname) ||
        url.username || url.password || url.pathname !== '/emails' || url.search || url.hash || !url.port)
      return null;
    return url.href === endpoint ? endpoint : null;
  } catch { return null; }
}

/** Signed profile names the exact public configuration and credential NAME,
 * never credential bytes. Limits are independently named numeric policy rows.
 * Missing/changed configuration refuses instead of taking a production default. */
export function systemEmailConfigurationLimits(
  env: MailEnvironment,
  practice = false,
): Readonly<Record<string, number>> | null {
  const endpoint = systemEmailEndpoint(env, practice);
  const names = ['SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK', 'SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS'];
  const limits: Record<string, number> = {};
  for (const name of names) {
    const raw = env[name];
    if (!raw || !/^[1-9][0-9]*$/.test(raw) || !Number.isSafeInteger(Number(raw))) return null;
    limits[name] = Number(raw);
  }
  if (!endpoint || !env.SYSTEM_EMAIL_NAMESPACE || !env.SYSTEM_EMAIL_PROVIDER_ACCOUNT || !env.SYSTEM_EMAIL_SENDER)
    return null;
  const digest = createHash('sha256').update(JSON.stringify([
    'system-mail-configuration-v1', endpoint, 'RESEND_API_KEY', practice,
    env.SYSTEM_EMAIL_NAMESPACE, env.SYSTEM_EMAIL_PROVIDER_ACCOUNT, env.SYSTEM_EMAIL_SENDER,
  ])).digest('hex');
  limits[`system_email.configuration.${digest}`] = 1;
  return Object.freeze(limits);
}
