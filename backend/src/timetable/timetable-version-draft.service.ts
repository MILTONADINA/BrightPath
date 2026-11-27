import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { resolveTenantTimezone } from '../common/tenant-timezone.util';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  TimetableVersionCreateDraftDto,
  TimetableVersionDraftViewDto,
  TimetableVersionSaveEntriesDto,
} from './dto/timetable-version.dto';
import { DRAFT_SELECT, toDraftView } from './timetable-version-draft.helper';
import { validateDraftVersion } from './timetable-version-draft-validate.helper';
import {
  assertSlotLimits,
  createDraftRow,
  draftByIntent,
  writeDraftSlots,
} from './timetable-version-draft-write.helper';
import {
  requireTimetablePolicy,
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';

const notFound = () =>
  new DomainException(
    ErrorCode.TIMETABLE_VERSION_NOT_FOUND,
    'Timetable draft not found',
  );

/**
 * Drafting (FR-008, FR-009, FR-010, FR-015). A draft is its own row: creating,
 * editing or validating it never touches the published version learners and
 * teachers see. Publication is a separate deliberate operation.
 */
@Injectable()
export class TimetableVersionDraftService {
  constructor(private readonly prisma: PrismaService) {}

  createDraft(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: TimetableVersionCreateDraftDto,
  ): Promise<TimetableVersionDraftViewDto> {
    return this.applied(async () => {
      const org = await timetableVersionSchool(
        this.prisma,
        actorId,
        tenantId,
        scope,
      );
      const replay = await draftByIntent(this.prisma, tenantId, org, dto);
      if (replay) return replay;
      const policy = await requireTimetablePolicy(this.prisma, tenantId, org);
      const period = await this.prisma.terms.findFirst({
        where: { id: dto.period_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!period) {
        throw new DomainException(
          ErrorCode.TIMETABLE_VALIDATION_FAILED,
          'The academic period was not found',
          { errors: [{ type: 'wrong_period' }] },
        );
      }
      return createDraftRow(this.prisma, {
        actorId,
        tenantId,
        org,
        policyId: policy.id,
        timezone: await resolveTenantTimezone(this.prisma, tenantId),
        baseVersion: await this.pointerVersion(tenantId, org, dto.period_id),
        dto,
      });
    });
  }

  saveEntries(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    draftId: string,
    dto: TimetableVersionSaveEntriesDto,
  ): Promise<TimetableVersionDraftViewDto> {
    return this.applied(async () => {
      const org = await timetableVersionSchool(
        this.prisma,
        actorId,
        tenantId,
        scope,
      );
      const draft = await this.draft(tenantId, org, draftId);
      const policy = await requireTimetablePolicy(this.prisma, tenantId, org);
      await writeDraftSlots(this.prisma, {
        tenantId,
        org,
        draftId,
        policyId: policy.id,
        baseVersion: await this.pointerVersion(tenantId, org, draft.period_id),
        timezone: await resolveTenantTimezone(this.prisma, tenantId),
        total: assertSlotLimits(policy, draft.slot_count, dto),
        dto,
      });
      return this.validateInScope(actorId, tenantId, org, draftId, false);
    });
  }

  /** Deliberate validation: a draft with no errors becomes `validated`. */
  validate(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    draftId: string,
  ): Promise<TimetableVersionDraftViewDto> {
    return this.applied(async () => {
      const org = await timetableVersionSchool(
        this.prisma,
        actorId,
        tenantId,
        scope,
      );
      return this.validateInScope(actorId, tenantId, org, draftId, true);
    });
  }

  get(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    draftId: string,
  ): Promise<TimetableVersionDraftViewDto> {
    return this.applied(async () => {
      const org = await timetableVersionSchool(
        this.prisma,
        actorId,
        tenantId,
        scope,
      );
      return toDraftView(await this.draft(tenantId, org, draftId));
    });
  }

  private async validateInScope(
    actorId: string,
    tenantId: string,
    org: string,
    draftId: string,
    deliberate: boolean,
  ): Promise<TimetableVersionDraftViewDto> {
    return validateDraftVersion(this.prisma, {
      actorId,
      tenantId,
      org,
      draft: await this.draft(tenantId, org, draftId),
      deliberate,
    });
  }

  private applied<T>(run: () => Promise<T>): Promise<T> {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      run,
    );
  }

  private async pointerVersion(tenantId: string, org: string, period: string) {
    const pointer = await this.prisma.timetable_publication_pointer.findFirst({
      where: { tenant_id: tenantId, organization_id: org, period_id: period },
      select: { pointer_version: true },
    });
    return pointer?.pointer_version ?? 0;
  }

  private async draft(tenantId: string, org: string, id: string) {
    const row = await this.prisma.timetable_versions.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: org,
        state: { in: ['draft', 'validated'] },
      },
      select: DRAFT_SELECT,
    });
    if (!row) throw notFound();
    return row;
  }
}
