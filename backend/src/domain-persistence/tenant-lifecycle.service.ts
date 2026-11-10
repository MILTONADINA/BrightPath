import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  evaluateArchiveEdge,
  evaluateRestoreEdge,
  type TenantLifecycleState,
} from '../common/graph-domain-persistence-policy-helper';
import {
  persistenceNotFound,
  requestDigest,
} from './domain-persistence-identity.helper';
import type {
  DomainPersistenceArchiveTenantDto,
  DomainPersistenceRestoreTenantDto,
  DomainPersistenceTenantLifecycleView,
} from './dto/domain-persistence-lifecycle.dto';
import {
  appendTransition,
  forbiddenEdge,
  latestTransition,
  lifecycleView,
  replayTransition,
} from './tenant-lifecycle.helper';

/**
 * BP-TENANT-ARCHIVE-001 (feature 14): archive is a reversible access and
 * retention transition recorded as an append-only, versioned edge. Nothing is
 * deleted; restore returns the tenant to the state it was archived from with
 * the same identity, scope and history. Disabled in FIRST_SCHOOL_PORTAL_V1
 * (list C) and, until the archivable states are decided, every archive edge
 * is refused by the policy helper.
 */
@Injectable()
export class TenantLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async archive(
    operatorId: string,
    tenantId: string,
    dto: DomainPersistenceArchiveTenantDto,
  ): Promise<DomainPersistenceTenantLifecycleView> {
    await this.requireTenant(tenantId);
    const effectiveAt = new Date(dto.effective_at);
    const digest = requestDigest({
      op: 'archive',
      tenantId,
      reason: dto.reason,
      effective_at: effectiveAt.toISOString(),
    });
    return this.transition(operatorId, tenantId, dto.intent_id, digest, (latest) => {
      const from = (latest?.to_state ?? null) as TenantLifecycleState | null;
      const verdict = evaluateArchiveEdge(from);
      if (!verdict.allowed) throw forbiddenEdge(verdict.reason);
      return { from, to: 'ARCHIVED', reason: dto.reason, effectiveAt };
    });
  }

  async restore(
    operatorId: string,
    tenantId: string,
    dto: DomainPersistenceRestoreTenantDto,
  ): Promise<DomainPersistenceTenantLifecycleView> {
    await this.requireTenant(tenantId);
    const digest = requestDigest({ op: 'restore', tenantId, reason: dto.reason });
    return this.transition(operatorId, tenantId, dto.intent_id, digest, (latest) => {
      const verdict = evaluateRestoreEdge(
        (latest?.to_state ?? null) as TenantLifecycleState | null,
        (latest?.from_state ?? null) as TenantLifecycleState | null,
      );
      if (!verdict.allowed) throw forbiddenEdge(verdict.reason);
      return {
        from: 'ARCHIVED',
        to: verdict.to,
        reason: dto.reason,
        effectiveAt: new Date(),
      };
    });
  }

  private async transition(
    operatorId: string,
    tenantId: string,
    intentId: string,
    digest: string,
    decide: (latest: Awaited<ReturnType<typeof latestTransition>>) => {
      from: TenantLifecycleState | null;
      to: TenantLifecycleState;
      reason: string;
      effectiveAt: Date;
    },
  ): Promise<DomainPersistenceTenantLifecycleView> {
    return this.prisma.$transaction(async (tx) => {
      const prior = await replayTransition(tx, tenantId, intentId, digest);
      if (prior) return lifecycleView(prior);
      const latest = await latestTransition(tx, tenantId);
      const edge = decide(latest);
      const row = await appendTransition(tx, {
        tenantId,
        version: (latest?.version ?? 0) + 1,
        ...edge,
        actorId: operatorId,
        intentId,
        digest,
      });
      await this.audit.logAwait(
        {
          tenantId,
          userId: operatorId,
          action: 'UPDATE',
          resourceType: 'TenantLifecycle',
          resourceId: tenantId,
          changes: { from: edge.from, to: edge.to, version: row.version },
        },
        { tx },
      );
      return lifecycleView(row);
    });
  }

  private async requireTenant(tenantId: string): Promise<void> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { id: true },
    });
    if (!tenant) throw persistenceNotFound('Tenant');
  }
}
