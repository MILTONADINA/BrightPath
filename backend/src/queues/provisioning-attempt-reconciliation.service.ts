import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import * as ownership from './provisioning-identity-ownership.helper';
import {
  type AttemptEvent,
  type AttemptMetadata,
  deliverPendingAccountSetup,
  parseAttemptMetadata,
  PROVISIONING_ATTEMPT_EVENT,
} from './provisioning-attempt-reconciliation.helper';
import {
  delegateAttemptCleanup,
  json,
} from './provisioning-attempt-cleanup.helper';

const MAX_BATCH = 100;
const STALE_AFTER_MS = 10 * 60 * 1000;

export interface ProvisioningAttemptReconciliationResult {
  reconciled: number;
  failed: number;
  remaining: number;
}

/** Reconciles stale Edge/backend account sagas without an operator action. */
@Injectable()
export class ProvisioningAttemptReconciliationService {
  private readonly logger = new Logger(
    ProvisioningAttemptReconciliationService.name,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseService: SupabaseService,
    private readonly config: ConfigService,
    private readonly redirects: RedirectAllowlistService,
  ) {}

  async reconcilePending(
    limit = 50,
    now = new Date(),
  ): Promise<ProvisioningAttemptReconciliationResult> {
    const take = Math.min(Math.max(Math.trunc(limit), 1), MAX_BATCH);
    const events = await this.prisma.security_audit_events.findMany({
      where: {
        event_type: PROVISIONING_ATTEMPT_EVENT,
        resolved: false,
        updated_at: {
          lte: new Date(now.getTime() - STALE_AFTER_MS),
        },
      },
      select: { id: true, tenant_id: true, metadata: true },
      orderBy: [{ updated_at: 'asc' }, { id: 'asc' }],
      take,
    });
    let reconciled = 0;
    let failed = 0;
    for (const event of events) {
      try {
        await this.reconcileOne(event);
        reconciled++;
      } catch (error) {
        failed++;
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(
          `Provisioning attempt ${event.id} failed: ${message}`,
        );
      }
    }
    const remaining = await this.prisma.security_audit_events.count({
      where: { event_type: PROVISIONING_ATTEMPT_EVENT, resolved: false },
    });
    return { reconciled, failed, remaining };
  }

  private async reconcileOne(event: AttemptEvent): Promise<void> {
    const metadata = parseAttemptMetadata(event.metadata);
    if (
      metadata.source === 'backend-staff-import' &&
      metadata.stage !== 'reserved' &&
      metadata.identity_custody !== 'verified'
    ) {
      throw new Error(
        'Imported staff create receipt requires operator reconciliation',
      );
    }
    if (metadata.stage === 'reserved') {
      await this.resolve(event, metadata, 'failed');
      return;
    }
    if (metadata.stage === 'auth_dispatching') {
      const changed = await this.prisma.security_audit_events.updateMany({
        where: {
          id: event.id,
          tenant_id: event.tenant_id,
          event_type: PROVISIONING_ATTEMPT_EVENT,
          resolved: false,
          AND: [
            {
              metadata: { path: ['owner_token'], equals: metadata.owner_token },
            },
            { metadata: { path: ['stage'], equals: 'auth_dispatching' } },
          ],
        },
        data: {
          metadata: json({ ...metadata, stage: 'auth_indeterminate' }),
          updated_at: new Date(),
        },
      });
      if (changed.count !== 1)
        throw new Error('Indeterminate receipt CAS lost');
      throw new Error(ownership.OWNERSHIP_UNPROVEN);
    }
    if (metadata.stage === 'auth_indeterminate')
      throw new Error(ownership.OWNERSHIP_UNPROVEN);
    if (
      metadata.stage === 'auth_created' ||
      metadata.stage === 'cleanup_pending'
    ) {
      if (!metadata.auth_user_id) throw new Error('Auth identity is missing');
      await delegateAttemptCleanup(
        this.prisma,
        event,
        metadata,
        metadata.auth_user_id,
      );
      return;
    }
    if (
      metadata.stage === 'setup_pending' ||
      metadata.stage === 'setup_in_doubt'
    ) {
      await this.resumeDelivery(event, metadata);
      return;
    }
    if (metadata.stage === 'completed' || metadata.stage === 'failed') {
      await this.resolve(event, metadata, metadata.stage);
      return;
    }
  }

  private async resumeDelivery(
    event: AttemptEvent,
    metadata: AttemptMetadata,
  ): Promise<void> {
    if (!metadata.auth_user_id) throw new Error('Auth identity is missing');
    const client = this.supabaseService.getClient();
    const auth = await client.auth.admin.getUserById(metadata.auth_user_id);
    if (auth.error || !auth.data?.user) {
      throw auth.error ?? new Error('Auth identity is unavailable');
    }
    const user = auth.data.user;
    if (
      (user.email ?? '').trim().toLowerCase() !== metadata.normalized_email ||
      user.user_metadata?.provisioning_attempt_id !== event.id
    ) {
      throw new Error('Auth identity does not match its provisioning attempt');
    }
    await deliverPendingAccountSetup(
      client,
      metadata,
      event.tenant_id,
      this.config.get<string>('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      (target) =>
        this.redirects.assertRedirectAllowed(target, 'portal', new Date()),
    );
    await this.resolve(event, metadata, 'completed');
  }

  private async resolve(
    event: AttemptEvent,
    metadata: AttemptMetadata,
    stage: 'completed' | 'failed',
  ): Promise<void> {
    const now = new Date();
    const changed = await this.prisma.security_audit_events.updateMany({
      where: {
        id: event.id,
        tenant_id: event.tenant_id,
        event_type: PROVISIONING_ATTEMPT_EVENT,
        resolved: false,
        AND: [
          { metadata: { path: ['owner_token'], equals: metadata.owner_token } },
          { metadata: { path: ['stage'], equals: metadata.stage } },
        ],
      },
      data: {
        resolved: true,
        resolved_at: now,
        updated_at: now,
        metadata: json({ ...metadata, stage, updated_at: now.toISOString() }),
      },
    });
    if (changed.count !== 1)
      throw new Error('Attempt resolution was not stored');
  }
}
