import { createHash } from 'node:crypto';
import { BadRequestException, Inject, Injectable } from '@nestjs/common';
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

/** An old definition of this school or of no school; never another school's. */
const ownOrNoSchool = (schoolId: string) => [
  { organization_id: schoolId },
  { organization_id: null },
];

export const MILESTONE_DEFINITION_RULES: SchoolRecordRules<MilestoneDefinitionDraftDto> =
  {
    family: FAMILY,
    key: (input, scope) => input.milestone_id ?? newDefinitionKey(input, scope),
    // Run on the effective key: a client never takes an existing row.
    async existingRow(prisma, scope, input) {
      const rows = await prisma.developmental_milestones.findMany({
        where: {
          tenant_id: scope.tenantId,
          OR: ownOrNoSchool(scope.schoolId),
          id: {
            in: input.milestone_id
              ? [input.milestone_id]
              : [newDefinitionKey(input, scope), input.intent_id],
          },
        },
        select: { id: true },
        take: 2,
      });
      if (rows.length === 0) return false;
      if (!input.milestone_id) return true;
      // Governed only once a version of it has been published.
      const published = await prisma.school_record_versions.findFirst({
        where: {
          tenant_id: scope.tenantId,
          family: FAMILY,
          record_key: input.milestone_id,
          publication: { isNot: null },
        },
        select: { id: true },
      });
      return published === null;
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
        // An old row passes here so that existingRow can refuse it by name.
        const known =
          series ??
          (await prisma.developmental_milestones.findFirst({
            where: {
              tenant_id: scope.tenantId,
              OR: ownOrNoSchool(scope.schoolId),
              id: input.milestone_id,
            },
            select: { id: true },
          }));
        if (!known) throw refuse('NOT_FOUND');
      }
      if (input.age_range_months_min > input.age_range_months_max) {
        throw new BadRequestException(
          'age_range_months_min must not exceed age_range_months_max',
        );
      }
      return {
        subjectUserId: null,
        fields: {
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
      // A row already under this id is never adopted: the publication fails
      // (another tenant's row fails on the primary key instead).
      const taken = await tx.developmental_milestones.findFirst({
        where: { id: version.record_key, tenant_id: version.tenant_id },
        select: { id: true },
      });
      if (taken) throw refuse('EXISTING_ROW_UNRECONCILED');
      // The table CHECK makes the required fields present for this family.
      await tx.developmental_milestones.create({
        data: {
          id: version.record_key,
          tenant_id: version.tenant_id,
          organization_id: version.organization_id,
          domain: version.domain as string,
          milestone_name: version.milestone_name as string,
          description: version.description,
          age_range_months_min: version.age_range_months_min as number,
          age_range_months_max: version.age_range_months_max as number,
          indicators: version.indicators,
          sort_order: version.sort_order,
        },
      });
    },
  };

/**
 * The key of a new definition is derived by the server from tenant, school and
 * intent: a replay names the same one and a client cannot choose it.
 */
function newDefinitionKey(
  input: { intent_id: string },
  scope: { tenantId: string; schoolId: string },
): string {
  const hex = createHash('sha256')
    .update(`${FAMILY}|${scope.tenantId}|${scope.schoolId}|${input.intent_id}`)
    .digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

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
