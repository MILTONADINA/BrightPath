import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { TenantLifecycleState } from '../common/graph-domain-persistence-policy-helper';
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
import { decideLifecycleEdge } from './tenant-lifecycle-edges.helper';

/**
 * BP-TENANT-ARCHIVE-001 (feature 14): archive is a reversible access and
 * retention transition recorded as an append-only, versioned edge. Nothing is
 * deleted; restore returns the tenant to the state it was archived from with
 * the same identity, scope and history. Disabled in FIRST_SCHOOL_PORTAL_V1
 * (list C) and, until the archivable states are decided, every archive edge
 * is refused. Every edge is looked up in the explicit matrix
 * (tenant-lifecycle-edges.helper.ts) inside the transaction, against the
 * latest versioned transition, so a racing transition cannot slip past it.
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
    return this.transition(
      operatorId,
      tenantId,
      dto.intent_id,
      digest,
      (latest) => {
        const decision = decideLifecycleEdge({
          operation: 'archive',
          currentState: latest?.to_state,
          archivedFrom: null,
          requestedEffectiveAt: effectiveAt,
          body: dto,
          now: new Date(),
        });
        if (!decision.allowed) throw forbiddenEdge(decision.reason);
        const from = (latest?.to_state ?? null) as TenantLifecycleState | null;
        return {
          from,
          to: decision.to,
          reason: dto.reason,
          effectiveAt: decision.effectiveAt,
        };
      },
    );
  }

  async restore(
    operatorId: string,
    tenantId: string,
    dto: DomainPersistenceRestoreTenantDto,
  ): Promise<DomainPersistenceTenantLifecycleView> {
    await this.requireTenant(tenantId);
    const digest = requestDigest({
      op: 'restore',
      tenantId,
      reason: dto.reason,
    });
    return this.transition(
      operatorId,
      tenantId,
      dto.intent_id,
      digest,
      (latest) => {
        // Restore keeps identity, scope and history: same tenant id, one appended
        // row, back to exactly the state the tenant was archived from.
        const decision = decideLifecycleEdge({
          operation: 'restore',
          currentState: latest?.to_state,
          archivedFrom: latest?.from_state,
          body: dto,
          now: new Date(),
        });
        if (!decision.allowed) throw forbiddenEdge(decision.reason);
        return {
          from: 'ARCHIVED',
          to: decision.to,
          reason: dto.reason,
          effectiveAt: decision.effectiveAt,
        };
      },
    );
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
