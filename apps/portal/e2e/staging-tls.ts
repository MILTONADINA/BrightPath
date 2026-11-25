/**
 * Local staging serves TLS from its own throwaway CA (deploy/selfhost/staging/certs), which no
 * browser trusts. Rather than disable certificate checks, pin exactly the staging leaf key:
 * E2E_STAGING_LEAF_SPKI is the base64 SHA-256 of the leaf's SubjectPublicKeyInfo
 *   openssl x509 -in deploy/selfhost/staging/certs/leaf.crt -pubkey -noout \
 *     | openssl pkey -pubin -outform der | openssl dgst -sha256 -binary | base64
 * Honoured only for a loopback APP_URL (localhost or a *.localhost name); otherwise nothing changes.
 */
// Kept local (not imported from list-a-gate) so loading the config never reads the credential fixture.
function loopbackHost(appUrl: string): boolean {
  try {
    const { hostname } = new URL(appUrl);
    return ['localhost', '127.0.0.1', '[::1]'].includes(hostname) || (hostname.length > 10 && hostname.endsWith('.localhost'));
  } catch {
    return false;
  }
}

const SPKI_SHA256_BASE64 = /^[A-Za-z0-9+/]{43}=$/;

export function stagingTlsLaunchArgs(env: Record<string, string | undefined>): string[] {
  const spki = env.E2E_STAGING_LEAF_SPKI?.trim();
  if (!spki || !env.APP_URL || !loopbackHost(env.APP_URL)) return [];
  if (!SPKI_SHA256_BASE64.test(spki)) {
    throw new Error('REFUSED: E2E_STAGING_LEAF_SPKI must be a base64 SHA-256 SPKI digest (44 characters).');
  }
  return [`--ignore-certificate-errors-spki-list=${spki}`];
}
