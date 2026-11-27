import type { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 76 migration step 2 read path: the probe signs with the CURRENT
 * `webhook_signing_keys` row, decrypted through the existing helper. The
 * settings JSON is never a secret source again; a config whose secret has not
 * been migrated has no key row and the probe refuses rather than signing with
 * (or revealing) plaintext.
 */
type KeyReader = Pick<
  PrismaService,
  'webhook_subscriptions' | 'webhook_signing_keys'
>;

export interface WebhookSecretDecoder {
  decrypt(ciphertext: string): string;
}

/** Decrypted CURRENT key for the tenant's subscription at this URL, or null. */
export async function currentWebhookSigningSecret(
  prisma: KeyReader,
  encryption: WebhookSecretDecoder,
  tenantId: string | null,
  url: string,
): Promise<string | null> {
  // tenantId null is the tenant-less platform probe: there is no subscription
  // scope to read a key in, so it can never sign.
  if (!tenantId) return null;
  const subscription = await prisma.webhook_subscriptions.findFirst({
    where: { tenant_id: tenantId, url },
    select: { id: true, organization_id: true },
  });
  if (!subscription) return null;
  const key = await prisma.webhook_signing_keys.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: subscription.organization_id,
      subscription_id: subscription.id,
      state: 'CURRENT',
    },
    select: { secret_encrypted: true },
  });
  if (!key) return null;
  return encryption.decrypt(key.secret_encrypted);
}
