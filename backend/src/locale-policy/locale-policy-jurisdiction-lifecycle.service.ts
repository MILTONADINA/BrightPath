import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LocalePolicyApproveJurisdictionDto,
  LocalePolicyDraftJurisdictionDto,
  LocalePolicyJurisdictionPageQueryDto,
} from './dto/locale-policy-jurisdiction-lifecycle.dto';
import type { ControlPlaneAuthorityPort } from './locale-policy-authority.ports';
import { JURISDICTION_CONTROL_AUTHORITY } from './locale-policy-jurisdiction-authority.service';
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
    @Inject(JURISDICTION_CONTROL_AUTHORITY)
    private readonly authority: ControlPlaneAuthorityPort,
  ) {}

  async draft(actorId: string, dto: LocalePolicyDraftJurisdictionDto) {
    this.require(await this.authority.mayDraft(FAMILY, actorId));
    return mapLifecycleRace(
      () =>
        this.prisma.$transaction((tx) =>
          runWithTenantIntent(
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
          ),
        ),
      'LOCALE.LIFECYCLE.STALE_BASE',
    );
  }

  async publish(
    actorId: string,
    draftId: string,
    dto: LocalePolicyApproveJurisdictionDto,
  ) {
    this.require(await this.authority.mayApprove(FAMILY, actorId));
    return mapLifecycleRace(
      () =>
        this.prisma.$transaction((tx) =>
          runWithTenantIntent(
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
          ),
        ),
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
    return recordPage(rows, query.limit, jurisdictionDraftView);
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
