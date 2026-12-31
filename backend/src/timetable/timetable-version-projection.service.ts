import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  exceptedPairs,
  flagClashes,
  learnerCohorts,
  learnerRegistrations,
  projectionConflicts,
  registeredSlotsWhere,
} from './timetable-version-projection.helper';
import {
  requireTimetablePolicy,
  TIMETABLE_VERSIONS_FEATURE,
  TIMETABLE_VERSIONS_MIGRATION,
} from './timetable-version-policy.helper';
import { timetableVersionSchool } from './timetable-version-scope.helper';
import { SLOT_VIEW_SELECT, toSlotView } from './timetable-version-view.helper';

const notFound = () =>
  new DomainException(
    ErrorCode.TIMETABLE_NO_PUBLISHED_VERSION,
    'No timetable is published',
  );

/**
 * A learner's timetable projection (FR-001, FR-002, US-89.1). The institution's
 * versioned allocation policy, never its taxonomy, selects the model: under
 * personal_registration the slots are those of the learner's exact current
 * registrations; under fixed_cohort they are the cohort's. A changed allocation
 * policy or a section changed after publication never silently replaces the
 * published timetable: it stays, and a reviewable version conflict is returned.
 * Overlapping registered slots are both shown and flagged, never dropped.
 */
@Injectable()
export class TimetableVersionProjectionService {
  constructor(private readonly prisma: PrismaService) {}

  project(
    actorId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    studentId: string,
    periodId: string,
  ) {
    return requireAppliedSchema(
      TIMETABLE_VERSIONS_FEATURE,
      TIMETABLE_VERSIONS_MIGRATION,
      async () => {
        const org = await timetableVersionSchool(
          this.prisma,
          actorId,
          tenantId,
          scope,
        );
        const student = await this.prisma.students.findFirst({
          where: {
            id: studentId,
            tenant_id: tenantId,
            organization_id: org,
            deleted_at: null,
          },
          select: { id: true },
        });
        if (!student) throw notFound();
        const policy = await requireTimetablePolicy(this.prisma, tenantId, org);
        const pointer =
          await this.prisma.timetable_publication_pointer.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: org,
              period_id: periodId,
            },
            select: { version_id: true },
          });
        const version = pointer?.version_id
          ? await this.prisma.timetable_versions.findFirst({
              where: {
                id: pointer.version_id,
                tenant_id: tenantId,
                organization_id: org,
                state: 'published',
              },
              select: {
                id: true,
                version_no: true,
                school_timezone: true,
                published_at: true,
                policy_versions: true,
                source_draft_id: true,
              },
            })
          : null;
        if (!version) throw notFound();
        const personal = policy.allocation_model === 'personal_registration';
        const owned = personal
          ? await learnerRegistrations(this.prisma, tenantId, org, studentId)
          : await learnerCohorts(this.prisma, tenantId, org, studentId);
        const conflicts = projectionConflicts(version, policy, owned.updatedAt);
        const registered = personal
          ? await registeredSlotsWhere(this.prisma, tenantId, org, owned)
          : null;
        const slots =
          owned.ids.length === 0
            ? []
            : await this.prisma.timetable_version_slots.findMany({
                where: {
                  tenant_id: tenantId,
                  organization_id: org,
                  version_id: version.id,
                  ...(registered
                    ? registered.where
                    : { cohort_ids: { hasSome: owned.ids } }),
                },
                orderBy: { slot_no: 'asc' },
                take: 100,
                select: SLOT_VIEW_SELECT,
              });
        const views = slots.map((row) => toSlotView(row, []));
        return {
          allocation_model: policy.allocation_model,
          version: {
            id: version.id,
            version_no: version.version_no,
            school_timezone: version.school_timezone,
          },
          retained: conflicts.length > 0,
          ...(registered?.unmapped
            ? { section_notice: 'No section is mapped yet.' }
            : {}),
          version_conflicts: conflicts,
          slots: personal
            ? flagClashes(
                views,
                await exceptedPairs(
                  this.prisma,
                  tenantId,
                  org,
                  version.source_draft_id,
                ),
              )
            : views,
        };
      },
    );
  }
}
