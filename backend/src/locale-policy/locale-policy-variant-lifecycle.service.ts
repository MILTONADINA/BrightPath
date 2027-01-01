import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type {
  LocalePolicyApproveDraftDto,
  LocalePolicyRecordPageQueryDto,
} from './dto/locale-policy-lifecycle-common.dto';
import type { LocalePolicyDraftSchemaVariantDto } from './dto/locale-policy-variant-lifecycle.dto';
import {
  CONTROL_PLANE_AUTHORITY,
  type ControlPlaneAuthorityPort,
} from './locale-policy-authority.ports';
import { runWithControlIntent } from './locale-policy-control-intent.helper';
import {
  keysetArgs,
  mapLifecycleRace,
  recordPage,
} from './locale-policy-lifecycle.helper';
import { LifecycleRefusalException } from './locale-policy-lifecycle.refusal';
import {
  insertVariantDraft,
  readVariantDraft,
  readVariantPublication,
  publishVariantDraft,
  variantDraftView,
  variantPublicationView,
} from './locale-policy-variant-lifecycle.helper';
import { LocalePolicyWriteFence } from './locale-policy-write-fence';

const FAMILY = 'institution_schema_variants';

/**
 * J126: the lifecycle of institution_schema_variants (platform control-plane,
 * closed catalogue). One operator drafts, a different one publishes.
 */
@Injectable()
export class LocalePolicyVariantLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONTROL_PLANE_AUTHORITY)
    private readonly authority: ControlPlaneAuthorityPort,
    private readonly fence: LocalePolicyWriteFence,
  ) {}

  async draft(
    actorId: string,
    dto: LocalePolicyDraftSchemaVariantDto,
    sessionId: string | null = null,
  ) {
    this.require(await this.authority.mayDraft(FAMILY, actorId));
    return mapLifecycleRace(
      () =>
        this.prisma.$transaction(async (tx) => {
          await this.fence.hold(tx, FAMILY, actorId, sessionId);
          this.require(await this.authority.mayDraft(FAMILY, actorId, tx));
          return runWithControlIntent(
            tx,
            {
              actorId,
              operation: 'LOCALE_VARIANT_DRAFT',
              targetId: null,
              body: dto,
            },
            {
              create: () => insertVariantDraft(tx, actorId, dto),
              read: (id) => readVariantDraft(tx, id),
            },
          );
        }),
      'LOCALE.LIFECYCLE.STALE_BASE',
    );
  }

  async publish(
    actorId: string,
    draftId: string,
    dto: LocalePolicyApproveDraftDto,
    sessionId: string | null = null,
  ) {
    this.require(await this.authority.mayApprove(FAMILY, actorId));
    return mapLifecycleRace(
      () =>
        this.prisma.$transaction(async (tx) => {
          await this.fence.hold(tx, FAMILY, actorId, sessionId);
          this.require(await this.authority.mayApprove(FAMILY, actorId, tx));
          return runWithControlIntent(
            tx,
            {
              actorId,
              operation: 'LOCALE_VARIANT_PUBLISH',
              targetId: draftId,
              body: dto,
            },
            {
              create: () =>
                publishVariantDraft(tx, actorId, draftId, dto.decision_ref),
              read: (id) => readVariantPublication(tx, id),
            },
          );
        }),
      'LOCALE.LIFECYCLE.STALE_BASE',
    );
  }

  async listDrafts(actorId: string, query: LocalePolicyRecordPageQueryDto) {
    await this.requireReader(actorId);
    const { take, ...page } = keysetArgs({}, query);
    const rows = await this.prisma.institution_schema_variant_drafts.findMany({
      ...page,
      take,
    });
    // LC-010: the screen offers only the newest draft of a line.
    const heads = await this.prisma.institution_schema_variant_drafts.findMany({
      where: { code: { in: rows.map((row) => row.code) } },
      orderBy: { created_at: 'desc' },
      distinct: ['kind', 'code'],
      select: { kind: true, code: true, created_at: true },
    });
    const newest = new Map(
      heads.map((h) => [`${h.kind}:${h.code}`, h.created_at?.getTime()]),
    );
    return recordPage(rows, query.limit, (row) => ({
      ...variantDraftView(row),
      is_newest:
        newest.get(`${row.kind}:${row.code}`) === row.created_at.getTime(),
    }));
  }

  async listPublished(actorId: string, query: LocalePolicyRecordPageQueryDto) {
    await this.requireReader(actorId);
    const { take, ...page } = keysetArgs({}, query);
    const rows =
      await this.prisma.institution_schema_variant_publications.findMany({
        ...page,
        take,
      });
    return recordPage(rows, query.limit, variantPublicationView);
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
