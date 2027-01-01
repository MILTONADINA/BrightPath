import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { LocalePolicyRecordPageQueryDto } from './dto/locale-policy-lifecycle-common.dto';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LocalePolicyApproveJurisdictionDto,
  LocalePolicyDraftJurisdictionDto,
  LocalePolicyJurisdictionPageQueryDto,
} from './dto/locale-policy-jurisdiction-lifecycle.dto';
import {
  CONTROL_PLANE_AUTHORITY,
  type ControlPlaneAuthorityPort,
} from './locale-policy-authority.ports';
import { runWithTenantIntent } from './locale-policy-control-intent.helper';
import {
  insertJurisdictionDraft,
  readJurisdictionDraft,
  readJurisdictionPublication,
  jurisdictionDraftView,
  jurisdictionPublicationView,
  publishJurisdictionDraft,
} from './locale-policy-jurisdiction-lifecycle.helper';
import {
  keysetArgs,
  mapLifecycleRace,
  recordPage,
} from './locale-policy-lifecycle.helper';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';
import { LifecycleRefusalException } from './locale-policy-lifecycle.refusal';

const FAMILY = 'jurisdiction_profiles';

/**
 * J127: the lifecycle of jurisdiction_profiles (platform control-plane data
 * about one tenant). One operator drafts, a different one publishes.
 */
@Injectable()
export class LocalePolicyJurisdictionLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONTROL_PLANE_AUTHORITY)
    private readonly authority: ControlPlaneAuthorityPort,
    private readonly fence: LocalePolicyWriteFence,
  ) {}

  async draft(
    actorId: string,
    dto: LocalePolicyDraftJurisdictionDto,
    sessionId: string | null = null,
  ) {
    this.require(await this.authority.mayDraft(FAMILY, actorId));
    return mapLifecycleRace(
      () =>
        this.prisma.$transaction(async (tx) => {
          await this.hold(tx, dto.tenant_id, actorId, sessionId);
          this.require(await this.authority.mayDraft(FAMILY, actorId, tx));
          return runWithTenantIntent(
            tx,
            dto.tenant_id,
            {
              actorId,
              operation: 'LOCALE_JURISDICTION_DRAFT',
              targetId: dto.tenant_id,
              body: dto,
            },
            {
              create: () => insertJurisdictionDraft(tx, actorId, dto),
              read: (id) => readJurisdictionDraft(tx, id, dto.tenant_id),
            },
          );
        }),
      'LOCALE.LIFECYCLE.STALE_BASE',
    );
  }

  async publish(
    actorId: string,
    draftId: string,
    dto: LocalePolicyApproveJurisdictionDto,
    sessionId: string | null = null,
  ) {
    this.require(await this.authority.mayApprove(FAMILY, actorId));
    return mapLifecycleRace(
      () =>
        this.prisma.$transaction(async (tx) => {
          await this.hold(tx, dto.tenant_id, actorId, sessionId);
          this.require(await this.authority.mayApprove(FAMILY, actorId, tx));
          return runWithTenantIntent(
            tx,
            dto.tenant_id,
            {
              actorId,
              operation: 'LOCALE_JURISDICTION_PUBLISH',
              targetId: draftId,
              body: dto,
            },
            {
              create: () =>
                publishJurisdictionDraft(tx, actorId, {
                  draftId,
                  tenantId: dto.tenant_id,
                  decisionRef: dto.decision_ref,
                }),
              read: (id) => readJurisdictionPublication(tx, id, dto.tenant_id),
            },
          );
        }),
      'LOCALE.LIFECYCLE.STALE_BASE',
    );
  }

  async listDrafts(
    actorId: string,
    query: LocalePolicyJurisdictionPageQueryDto,
  ) {
    await this.requireReader(actorId);
    const { take, ...page } = keysetArgs({ tenant_id: query.tenant_id }, query);
    const rows = await this.prisma.jurisdiction_profile_drafts.findMany({
      ...page,
      take,
    });
    // LC-010: the screen offers only the tenant's newest draft.
    const head = await this.prisma.jurisdiction_profile_drafts.findFirst({
      where: { tenant_id: query.tenant_id },
      orderBy: { created_at: 'desc' },
      select: { created_at: true },
    });
    return recordPage(rows, query.limit, (row) => ({
      ...jurisdictionDraftView(row),
      is_newest: row.created_at.getTime() === head?.created_at.getTime(),
    }));
  }

  async listPublished(
    actorId: string,
    query: LocalePolicyJurisdictionPageQueryDto,
  ) {
    await this.requireReader(actorId);
    const { take, ...page } = keysetArgs({ tenant_id: query.tenant_id }, query);
    const rows = await this.prisma.jurisdiction_profile_publications.findMany({
      ...page,
      take,
    });
    return recordPage(rows, query.limit, jurisdictionPublicationView);
  }

  /** The tenants a profile can be drafted for, for the picker. */
  async tenants(actorId: string, query: LocalePolicyRecordPageQueryDto) {
    await this.requireReader(actorId);
    const { take, ...page } = keysetArgs({ is_active: true }, query);
    const rows = await this.prisma.tenants.findMany({
      ...page,
      take,
      select: { id: true, name: true },
    });
    return recordPage(rows, query.limit, (row) => row);
  }

  private hold(
    tx: Prisma.TransactionClient,
    tenantId: string,
    actorId: string,
    sessionId: string | null,
  ): Promise<void> {
    return this.fence.hold(tx, `${FAMILY}:${tenantId}`, actorId, sessionId);
  }

  private async requireReader(actorId: string): Promise<void> {
    this.require(
      (await this.authority.mayDraft(FAMILY, actorId)) ||
        (await this.authority.mayApprove(FAMILY, actorId)),
    );
  }

  private require(allowed: boolean): void {
    if (!allowed)
      throw new LifecycleRefusalException('LOCALE.CONTROL.NOT_AUTHORIZED');
  }
}
