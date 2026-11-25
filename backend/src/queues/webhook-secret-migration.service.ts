import { Injectable } from '@nestjs/common';
import { Prisma, type PrismaClient } from '@prisma/client';
import { EncryptionService } from '../common/encryption.service';
import {
  WEBHOOK_SETTINGS_KEY,
  backfillRequestDigest,
  derivedBackfillIntentId,
  emptyMigrationReport,
  entryEvents,
  entryOrganizationId,
  entryUrl,
  isUuid,
  plaintextSecretEntries,
  stripRelocatedSecrets,
  type StoredWebhookEntry,
  type WebhookSecretMigrationReport,
} from './webhook-secret-relocation.helper';

export type { WebhookSecretMigrationReport } from './webhook-secret-relocation.helper';

type Tx = Prisma.TransactionClient;

/** The only client capability the relocation needs (the Nest Prisma service has it). */
export type WebhookSecretMigrationClient = Pick<PrismaClient, '$transaction'>;

interface ResolvedSubscription {
  id: string;
  organization_id: string;
  created: boolean;
}

/**
 * Feature 76 migration step 2 (BP-BLUEPRINT-0462-001): the tenant's stored
 * webhook settings JSON still carried each endpoint's plaintext `secret`
 * (spec line 286). This one-shot migration writes that value into an encrypted
 * `webhook_signing_keys` row — never a new key, never a key in SQL — and
 * removes the plaintext field in the SAME transaction, so a reader can never
 * observe one without the other.
 *
 * Idempotent: a rerun sees no plaintext field and writes nothing. Tenant
 * scoped: every read and write names `tenant_id`, and a settings row or
 * subscription belonging to another tenant is never selected. An entry whose
 * secret cannot be moved (no school scope, no usable URL/events) is left
 * exactly as stored and counted, so no secret is silently discarded.
 */
@Injectable()
export class WebhookSecretMigrationService {
  constructor(
    private readonly prisma: WebhookSecretMigrationClient,
    private readonly encryption: EncryptionService,
  ) {}

  /** Move one tenant's plaintext settings secrets; a no-op when none remain. */
  async relocateTenant(
    tenantId: string,
  ): Promise<WebhookSecretMigrationReport> {
    return this.prisma.$transaction(
      async (tx) => this.relocateInTransaction(tx, tenantId),
      { timeout: 30_000 },
    );
  }

  private async relocateInTransaction(
    tx: Tx,
    tenantId: string,
  ): Promise<WebhookSecretMigrationReport> {
    const report = emptyMigrationReport(tenantId);
    const row = await tx.tenant_admin_settings.findFirst({
      where: { tenant_id: tenantId, key: WEBHOOK_SETTINGS_KEY },
      select: { id: true, value: true },
    });
    if (!row) return report;
    report.settings_found = true;
    const stored = row.value;
    if (!Array.isArray(stored)) return report;
    const secrets = plaintextSecretEntries(stored);
    report.entries_with_secret = secrets.length;
    if (secrets.length === 0) return report;

    const handled = new Set<number>();
    for (const { index, secret } of secrets) {
      const entry = stored[index];
      if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) {
        report.entries_unresolved += 1;
        continue;
      }
      const subscription = await this.resolveSubscription(tx, tenantId, entry);
      if (!subscription) {
        report.entries_unresolved += 1;
        continue;
      }
      if (subscription.created) report.subscriptions_created += 1;
      const existing = await tx.webhook_signing_keys.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: subscription.organization_id,
          subscription_id: subscription.id,
          state: 'CURRENT',
        },
        select: { id: true },
      });
      if (existing) {
        report.keys_already_present += 1;
      } else {
        await this.createActiveKey(tx, tenantId, subscription, secret);
        report.keys_created += 1;
      }
      handled.add(index);
    }
    if (handled.size === 0) return report;

    const cleaned = stripRelocatedSecrets(stored, handled);
    await tx.tenant_admin_settings.updateMany({
      where: { id: row.id, tenant_id: tenantId },
      data: {
        value: cleaned as Prisma.InputJsonValue,
        updated_at: new Date(),
      },
    });
    return report;
  }

  /** Encrypted CURRENT key (the only state that signs) plus the pointer to it. */
  private async createActiveKey(
    tx: Tx,
    tenantId: string,
    subscription: ResolvedSubscription,
    secret: string,
  ): Promise<void> {
    const now = new Date();
    const key = await tx.webhook_signing_keys.create({
      data: {
        tenant_id: tenantId,
        organization_id: subscription.organization_id,
        subscription_id: subscription.id,
        secret_encrypted: this.encryption.encrypt(secret),
        state: 'CURRENT',
      },
      select: { id: true },
    });
    await tx.webhook_subscriptions.updateMany({
      where: {
        id: subscription.id,
        tenant_id: tenantId,
        organization_id: subscription.organization_id,
      },
      data: { current_key_id: key.id, updated_at: now },
    });
  }

  /** Existing subscription by id or URL, else one created in PENDING_VERIFICATION. */
  private async resolveSubscription(
    tx: Tx,
    tenantId: string,
    entry: StoredWebhookEntry,
  ): Promise<ResolvedSubscription | null> {
    const named = entry.subscription_id;
    if (isUuid(named)) {
      const byId = await tx.webhook_subscriptions.findFirst({
        where: { id: named, tenant_id: tenantId },
        select: { id: true, organization_id: true },
      });
      if (byId) return { ...byId, created: false };
    }
    const url = entryUrl(entry);
    if (!url) return null;
    const byUrl = await tx.webhook_subscriptions.findFirst({
      where: { tenant_id: tenantId, url },
      select: { id: true, organization_id: true },
    });
    if (byUrl) return { ...byUrl, created: false };
    const organizationId = entryOrganizationId(entry);
    const events = entryEvents(entry);
    if (!organizationId || !events) return null;
    // The stored JSON is tenant-written: an organization id must belong to
    // this tenant before a subscription is created under it.
    const organization = await tx.organizations.findFirst({
      where: { id: organizationId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!organization) return null;
    const created = await tx.webhook_subscriptions.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        url,
        events,
        status: 'PENDING_VERIFICATION',
        intent_id: derivedBackfillIntentId(tenantId, url),
        request_digest: backfillRequestDigest(tenantId, url, events),
      },
      select: { id: true, organization_id: true },
    });
    return { ...created, created: true };
  }
}
