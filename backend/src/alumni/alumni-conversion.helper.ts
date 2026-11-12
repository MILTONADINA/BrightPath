import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { conversionGrantStates } from '../common/graph-alumni-profile-consent-policy-helper';
import {
  assertStudentInAlumniScope,
  requireAlumniScope,
} from './alumni-organization-scope.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT FR-001 / FR-002 / FR-004 / US-50.1.
 *
 * Converting a graduated student creates ONE private alumni identity and
 * nothing else: no directory state, no purpose grant, no field grant, no
 * contact point. `is_contactable` is written false explicitly so the legacy
 * Boolean can never read as consent. The identity carries its own leaf
 * `organization_id` and `identity_version`. A replayed conversion for the
 * same (tenant, student) returns the first identity.
 */

const IDENTITY_SELECT = {
  id: true,
  tenant_id: true,
  student_id: true,
  organization_id: true,
  identity_version: true,
  status: true,
  full_name: true,
} as const;

function withGrantStates<T>(identity: T, replayed: boolean) {
  return {
    ...identity,
    replayed,
    directory_state: 'PRIVATE' as const,
    grant_states: conversionGrantStates(),
  };
}

export async function convertStudentToAlumni(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
  graduationYear: number,
  scope: ActorOrganizationScope | undefined,
) {
  const organizationId = await studentLeaf(prisma, tenantId, studentId, scope);
  const replayWhere = {
    student_id: studentId,
    tenant_id: tenantId,
    organization_id: organizationId,
  };
  const existing = await prisma.alumni.findFirst({
    where: replayWhere,
    select: IDENTITY_SELECT,
  });
  if (existing) return withGrantStates(existing, true);

  let replayed = false;
  const created = await prisma.alumni
    .create({
      data: {
        student_id: studentId,
        tenant_id: tenantId,
        organization_id: organizationId,
        identity_version: 1,
        // Institutional graduation record captured once at conversion; later
        // edits are refused (ALUMNI.AWARD.AUTHORITY_ONLY) and it is never
        // emitted as an award label.
        graduation_year: graduationYear,
        is_contactable: false,
        current_email: null,
        current_phone: null,
      },
      select: IDENTITY_SELECT,
    })
    .catch(async (err: unknown) => {
      // A concurrent conversion won the unique (student_id): replay it.
      if (isUniqueViolation(err)) {
        const winner = await prisma.alumni.findFirst({
          where: replayWhere,
          select: IDENTITY_SELECT,
        });
        if (winner) {
          replayed = true;
          return winner;
        }
      }
      throw err;
    });
  return withGrantStates(created, replayed);
}

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: unknown }).code === 'P2002'
  );
}

/**
 * FR-004: the student's own leaf school under the actor's tenant and leaf
 * scope. An unknown or out-of-scope student is not found; a student without
 * a leaf school is refused rather than widened to the tenant.
 */
async function studentLeaf(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  rawScope: ActorOrganizationScope | undefined,
): Promise<string> {
  await assertStudentInAlumniScope(prisma, tenantId, studentId, rawScope);
  const scope = requireAlumniScope(rawScope);
  const student = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
    },
    select: { organization_id: true },
  });
  if (!student?.organization_id) {
    throw new DomainException(
      ErrorCode.ALUMNI_AGGREGATE_INCOMPLETE,
      'The student has no school, so no alumni identity can be scoped',
      { reason: 'leaf_missing' },
    );
  }
  return student.organization_id;
}

/**
 * Staff create of an alumni identity (POST /alumni). Same rules as conversion:
 * own leaf scope read from the student (refused when unknown), identity
 * version 1, `is_contactable` pinned false, no contact copy or award label.
 */
export async function createAlumniIdentity(
  prisma: PrismaService,
  data: Prisma.alumniUncheckedCreateInput,
  scope: ActorOrganizationScope | undefined,
) {
  refuseNonConformingAlumniWrite(data, { creating: true });
  const tenantId = String(data.tenant_id);
  const studentId = String(data.student_id);
  const organizationId = await studentLeaf(prisma, tenantId, studentId, scope);
  return prisma.alumni.create({
    data: {
      ...data,
      organization_id: organizationId,
      identity_version: 1,
      is_contactable: false,
    },
  });
}

/** FR-002 / FR-005 / FR-008: staff edits that would assert consent or awards. */
export function refuseNonConformingAlumniWrite(
  data: object,
  opts: { creating?: boolean } = {},
): void {
  const keys = Object.keys(data).filter(
    (k) => (data as Record<string, unknown>)[k] !== undefined,
  );
  // A create records the institutional graduation year once; an update never
  // rewrites it. A degree title is never alumni input.
  const awardKeys = opts.creating
    ? ['degree_obtained']
    : ['graduation_year', 'degree_obtained'];
  if (keys.some((k) => awardKeys.includes(k))) {
    throw new DomainException(
      ErrorCode.ALUMNI_AWARD_AUTHORITY_ONLY,
      'Graduation and award labels come only from the academic authority',
    );
  }
  if (
    keys.some((k) =>
      [
        'current_email',
        'current_phone',
        'is_contactable',
        'linkedin_url',
      ].includes(k),
    )
  ) {
    throw new DomainException(
      ErrorCode.ALUMNI_CONSENT_REQUIRED,
      'Contact values and consent are set only by the alumnus',
    );
  }
}
