import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Db } from './institution-rules-scope.helper';

export interface ProgrammeScope {
  tenantId: string;
  organizationId: string;
}

const refusal =
  (
    Kind: new (body: { code: string; message: string }) => Error,
    code: string,
    message: string,
  ) =>
  () =>
    new Kind({ code: `ACADEMIC_PROGRAMME_${code}`, message });

export const programmeRefusals = {
  notFound: refusal(NotFoundException, 'NOT_FOUND', 'Programme not found'),
  departmentNotFound: refusal(
    NotFoundException,
    'DEPARTMENT_NOT_FOUND',
    'Department not found',
  ),
  draftNotFound: refusal(
    NotFoundException,
    'DRAFT_NOT_FOUND',
    'Draft not found',
  ),
  keyReused: refusal(
    ConflictException,
    'KEY_REUSED',
    'This Idempotency-Key was already used for a different request',
  ),
  identityChange: refusal(
    ConflictException,
    'IDENTITY_CHANGE_REFUSED',
    'A programme keeps its code and department',
  ),
  codeTaken: refusal(
    ConflictException,
    'CODE_TAKEN',
    'Another programme of this institution uses this code',
  ),
  selfPublish: refusal(
    ForbiddenException,
    'SELF_PUBLISH_REFUSED',
    'You drafted this programme. Invite and name another person as approver to publish it.',
  ),
  approverRequired: refusal(
    ForbiddenException,
    'APPROVER_REQUIRED',
    'Only an approver named by the school can publish. Invite and name an approver.',
  ),
  staleBase: refusal(
    ConflictException,
    'STALE_BASE',
    'The programme changed after the draft was made; draft it again',
  ),
  alreadyPublished: refusal(
    ConflictException,
    'ALREADY_PUBLISHED',
    'This draft is already published',
  ),
  firstNotEffective: refusal(
    UnprocessableEntityException,
    'FIRST_VERSION_NOT_EFFECTIVE',
    'The first version of a programme already in use must take effect now',
  ),
  concurrent: refusal(
    ConflictException,
    'CHANGED_CONCURRENTLY',
    'The programme changed concurrently; re-read and retry',
  ),
  notPublished: refusal(
    UnprocessableEntityException,
    'NOT_PUBLISHED',
    'This programme has no published version in force',
  ),
  notOffered: refusal(
    UnprocessableEntityException,
    'NOT_OFFERED',
    'The school does not offer this programme',
  ),
};

/** The school of a programme or department goes through its faculty. */
export const departmentInSchool = (scope: ProgrammeScope) => ({
  tenant_id: scope.tenantId,
  faculties: {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  },
});

/** The academic_programs row with this id in this school, if any. */
export function programmeInSchool(
  db: Db,
  scope: ProgrammeScope,
  programmeId: string,
) {
  return db.academic_programs.findFirst({
    where: {
      id: programmeId,
      tenant_id: scope.tenantId,
      academic_departments: departmentInSchool(scope),
    },
    select: { id: true, code: true, department_id: true },
  });
}

export async function assertDepartmentInSchool(
  db: Db,
  scope: ProgrammeScope,
  departmentId: string,
): Promise<void> {
  const department = await db.academic_departments.findFirst({
    where: { id: departmentId, ...departmentInSchool(scope) },
    select: { id: true },
  });
  if (!department) throw programmeRefusals.departmentNotFound();
}

export async function assertCodeFree(
  db: Db,
  tenantId: string,
  code: string,
): Promise<void> {
  const taken = await db.academic_programs.findFirst({
    where: { tenant_id: tenantId, code },
    select: { id: true },
  });
  if (taken) throw programmeRefusals.codeTaken();
}

/** A unique-key loser of two concurrent writes gets a stable conflict. */
export async function appendProgrammeOnce<T>(
  write: () => Promise<T>,
): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw programmeRefusals.concurrent();
    }
    throw error;
  }
}
