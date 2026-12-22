import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import {
  payloadOf,
  textOf,
} from '../../../departments/school-records/school-record-in-force.helper';
import { SchoolRecordLifecycle } from '../../../departments/school-records/school-record.lifecycle';
import {
  SCHOOL_RECORD_APPROVERS,
  refuse,
  type SchoolRecordApprovers,
  type SchoolRecordDrafters,
  type SchoolRecordRules,
} from '../../../departments/school-records/school-record.types';
import { PrismaService } from '../../../prisma/prisma.service';
import type { MilestoneDefinitionDraftDto } from './milestone-definition.dto';

export const MILESTONE_DEFINITION_DRAFTERS = 'MILESTONE_DEFINITION_DRAFTERS';

const FAMILY = 'developmental_milestone' as const;

export const MILESTONE_DEFINITION_RULES: SchoolRecordRules<MilestoneDefinitionDraftDto> =
  {
    family: FAMILY,
    // A new definition takes the intent id, so a replay names the same one.
    key: (input) => input.milestone_id ?? input.intent_id,
    async existingRow(prisma, scope, input) {
      if (!input.milestone_id) return false;
      const [row, series] = await Promise.all([
        prisma.developmental_milestones.findFirst({
          where: { id: input.milestone_id, tenant_id: scope.tenantId },
          select: { id: true },
        }),
        prisma.school_record_versions.findFirst({
          where: {
            tenant_id: scope.tenantId,
            family: FAMILY,
            record_key: input.milestone_id,
          },
          select: { id: true },
        }),
      ]);
      return row !== null && series === null;
    },
    async check(prisma, scope, input) {
      if (input.milestone_id) {
        const series = await prisma.school_record_versions.findFirst({
          where: {
            tenant_id: scope.tenantId,
            organization_id: scope.schoolId,
            family: FAMILY,
            record_key: input.milestone_id,
          },
          select: { id: true },
        });
        if (!series) throw refuse('NOT_FOUND');
      }
      if (input.age_range_months_min > input.age_range_months_max) {
        throw new BadRequestException(
          'age_range_months_min must not exceed age_range_months_max',
        );
      }
      return {
        subjectUserId: null,
        payload: {
          domain: input.domain,
          milestone_name: input.milestone_name,
          description: input.description ?? null,
          age_range_months_min: input.age_range_months_min,
          age_range_months_max: input.age_range_months_max,
          indicators: input.indicators,
          sort_order: input.sort_order ?? 0,
        },
      };
    },
    // SR-006: the row child progress references; never updated afterwards.
    async onFirstPublication(tx, version) {
      const payload = payloadOf(version.payload);
      await tx.developmental_milestones.createMany({
        data: [
          {
            id: version.record_key,
            tenant_id: version.tenant_id,
            organization_id: version.organization_id,
            domain: textOf(payload.domain),
            milestone_name: textOf(payload.milestone_name),
            description: textOf(payload.description) || null,
            age_range_months_min: Number(payload.age_range_months_min),
            age_range_months_max: Number(payload.age_range_months_max),
            indicators: Array.isArray(payload.indicators)
              ? payload.indicators.map((i) => textOf(i))
              : [],
            sort_order: Number(payload.sort_order),
          },
        ],
        skipDuplicates: true,
      });
    },
  };

/** feature-62 SR-001..SR-007: developmental milestone definitions, J087. */
@Injectable()
export class MilestoneDefinitionService extends SchoolRecordLifecycle<MilestoneDefinitionDraftDto> {
  constructor(
    prisma: PrismaService,
    @Inject(SCHOOL_RECORD_APPROVERS) approvers: SchoolRecordApprovers,
    @Inject(MILESTONE_DEFINITION_DRAFTERS) drafters: SchoolRecordDrafters,
  ) {
    super(prisma, approvers, drafters, MILESTONE_DEFINITION_RULES);
  }
}
