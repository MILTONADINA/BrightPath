import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { evaluatePrincipalAuthority } from '../common/graph-principal-capabilities-policy-helper';
import { refuse, requestDigest } from './principal-capabilities.helper';
import {
  composeCustomRole,
  delegableOperationIds,
} from './principal-custom-role.helper';
import { listGrantDeliveries } from './principal-grant-delivery.helper';
import {
  type PrincipalAccessAdminDeps,
  processExitFence,
  scheduleExitFence,
} from './principal-access-admin.helper';
import { type ExitFenceRunReport } from './principal-exit-read.helper';
import { type PrincipalActor } from './principal-capabilities.guard';
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import {
  type PrincipalCapabilitiesComposeCustomRoleDto,
  type PrincipalCapabilitiesExitFenceDto,
  type PrincipalCapabilitiesGrantListQueryDto,
  type PrincipalCapabilitiesPermissionCheckDto,
} from './dto/principal-capabilities.dto';

/** Reads, permission explanations, custom roles and exit fences (FEATURE-30). */
@Injectable()
export class PrincipalAccessAdminService {
  private readonly logger = new Logger(PrincipalAccessAdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: PrincipalCapabilitiesService,
  ) {}

  /** One keyset page of grants at one school; `access.grant.read` checked by the guard. */
  async list(
    actor: PrincipalActor,
    query: PrincipalCapabilitiesGrantListQueryDto,
  ) {
    const take = query.limit ?? 25;
    const items = await this.grants.store().listGrants({
      tenantId: actor.tenantId,
      organizationId: query.organization_id,
      principalId: query.principal_id,
      cursor: query.cursor,
      take,
    });
    return {
      items,
      next_cursor: items.length === take ? items[items.length - 1].id : null,
    };
  }

  /** Explains the caller's own access: the allowing grant id or a reason code, never a rank. */
  async check(
    actor: PrincipalActor,
    dto: PrincipalCapabilitiesPermissionCheckDto,
  ) {
    return evaluatePrincipalAuthority(this.grants.store(), {
      tenantId: actor.tenantId,
      principalId: actor.principalId,
      organizationId: dto.organization_id ?? null,
      operationId: dto.operation_id,
      at: new Date(),
      context: {
        path: 'request',
        mfaVerified: actor.mfaVerified,
        purpose: dto.purpose ?? null,
      },
    });
  }

  /** Delivery facts of one grant the actor can read. Never evidence of acceptance (FR-012). */
  async deliveries(actor: PrincipalActor, grantId: string) {
    const store = this.grants.store();
    const grant = await store.findGrant(actor.tenantId, grantId);
    const allowed =
      grant &&
      (
        await evaluatePrincipalAuthority(store, {
          tenantId: actor.tenantId,
          principalId: actor.principalId,
          organizationId: grant.organization_id,
          operationId: 'access.grant.read',
          at: new Date(),
          context: { path: 'request', mfaVerified: actor.mfaVerified },
        })
      ).allowed;
    if (!grant || !allowed)
      refuse(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'Not found');
    return {
      grant_status: grant.status,
      deliveries: await listGrantDeliveries(
        this.prisma,
        actor.tenantId,
        grant.organization_id,
        grant.id,
      ),
    };
  }

  /** Operations the composer may show (FR-008): only what the actor can delegate there. */
  async composerOptions(actor: PrincipalActor, organizationId: string) {
    const delegable = await this.grants.delegableSet(
      actor,
      'SCHOOL',
      organizationId,
    );
    return {
      organization_id: organizationId,
      scope_kind: 'SCHOOL' as const,
      operations: delegableOperationIds(delegable),
      authority_stamp: delegable.authorityStamp,
    };
  }

  /** Stores a denial-preserving composition (FR-007); assignment issues grants separately. */
  async compose(
    actor: PrincipalActor,
    dto: PrincipalCapabilitiesComposeCustomRoleDto,
  ) {
    const digest = requestDigest(dto);
    const prior = await this.prisma.access_custom_roles.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: dto.organization_id,
        intent_id: dto.intent_id,
      },
    });
    if (prior) {
      if (prior.request_digest !== digest) {
        throw new ConflictException({
          code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
        });
      }
      return prior;
    }
    const delegable = await this.grants.delegableSet(
      actor,
      'SCHOOL',
      dto.organization_id,
    );
    const composed = composeCustomRole(dto.components, delegable);
    return this.prisma.access_custom_roles.create({
      data: {
        tenant_id: actor.tenantId,
        organization_id: dto.organization_id,
        name: dto.name,
        components: composed.components as unknown as Prisma.InputJsonValue,
        operations: composed.operations,
        forbidden_purposes: composed.forbidden_purposes,
        created_by: actor.principalId,
        intent_id: dto.intent_id,
        request_digest: digest,
      },
    });
  }

  /** Schedules an exit fence with one separately reported work item per duty (FR-013, FR-017). */
  async scheduleExit(
    actor: PrincipalActor,
    dto: PrincipalCapabilitiesExitFenceDto,
  ) {
    return scheduleExitFence(this.deps(), actor, dto);
  }

  /**
   * Job entry (system sweep over due fences, each then processed under its own
   * tenant and school predicates). The creator's fence authority is re-checked
   * at this boundary (FR-003); a revoked creator leaves the fence for attention.
   * Step-up was proved when the fence was scheduled; it is a ceremony, not a
   * grant, so the job does not re-prove it. A failing fence stays SCHEDULED.
   */
  async runDueExitFences(now = new Date(), take = 50) {
    const due = await this.prisma.access_exit_fences.findMany({
      where: { status: 'SCHEDULED', effective_at: { lte: now } },
      orderBy: { effective_at: 'asc' },
      take: Math.min(take, 100),
    });
    const report: ExitFenceRunReport = { ran: due.length, fences: [] };
    for (const fence of due) {
      const result = await processExitFence(this.deps(), fence, now).catch(
        () => ({ due: true, items: {}, failed: true }),
      );
      report.fences.push({ fence_id: fence.id, ...result });
    }
    return report;
  }

  private deps(): PrincipalAccessAdminDeps {
    return { prisma: this.prisma, grants: this.grants, logger: this.logger };
  }
}
