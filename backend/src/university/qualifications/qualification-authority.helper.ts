import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { assertScopeCoversOrganization } from '../../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from '../university-authorization-context.helper';
import {
  QUALIFICATION_FAMILIES,
  assertWindow,
  type FactInput,
  type PolicyInput,
} from './qualification-contract';
import {
  denied,
  refuse,
  type QualificationFamily,
  type QualificationScope,
} from './qualification-contract';

/** Shared approver-grant builder supplies the real binding; no role/rank fallback. */
@Injectable()
export class QualificationApproverPort {
  isNamedApprover(
    _schoolOrInstitutionId: string,
    _family: string,
    _personId: string,
    _tenantId: string,
    _tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return Promise.resolve(false);
  }
}

export function qualificationScope(
  context: UniversityAuthorizationContext,
  organizationId: string,
  input: PolicyInput | FactInput,
): QualificationScope {
  assertScopeCoversOrganization(context.organizationScope, organizationId);
  if (
    !QUALIFICATION_FAMILIES.includes(input.family) ||
    !context.tenantId ||
    !context.userId ||
    !organizationId ||
    !input.programme_id ||
    !input.intent_id ||
    input.intent_id.length > 128 ||
    !Number.isInteger(input.version) ||
    input.version < 1
  )
    refuse('QUALIFICATION_INPUT_INVALID');
  assertWindow(input.effective_from, input.effective_to);
  return { tenant_id: context.tenantId, organization_id: organizationId };
}

export async function requireApprover(
  port: QualificationApproverPort,
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: string,
  actorId: string,
): Promise<void> {
  if (
    !(await port.isNamedApprover(
      scope.organization_id,
      family,
      actorId,
      scope.tenant_id,
      tx,
    ))
  )
    denied();
}

export async function requireProgramme(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: QualificationFamily,
  programmeId: string,
): Promise<void> {
  const school = await tx.organizations.findFirst({
    where: {
      tenant_id: scope.tenant_id,
      id: scope.organization_id,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    select: { id: true },
  });
  const research =
    family === 'staff_research_qualification' ||
    family === 'supervisor_conflict';
  const programme = research
    ? await tx.programs.findFirst({
        where: { ...scope, id: programmeId, is_active: true },
        select: { id: true },
      })
    : await tx.tertiary_programme_versions.findFirst({
        where: { ...scope, id: programmeId },
        select: { id: true },
      });
  if (!school || !programme) refuse('QUALIFICATION_RESOURCE_NOT_AVAILABLE');
}

/** Resolve a human identity server-side so a staff/student id cannot conceal self-approval. */
export async function subjectPerson(
  tx: Prisma.TransactionClient,
  scope: QualificationScope,
  family: QualificationFamily,
  id: string,
): Promise<string> {
  if (family === 'achievement' || family === 'prerequisite_waiver') {
    const student = await tx.students.findFirst({
      where: { ...scope, id, deleted_at: null, current_status: 'active' },
      select: { profile_id: true },
    });
    if (!student?.profile_id) refuse('QUALIFICATION_SUBJECT_NOT_AVAILABLE');
    return student.profile_id;
  }
  if (family === 'delivery_provider') {
    const person = await tx.profiles.findFirst({
      where: {
        tenant_id: scope.tenant_id,
        organization_id: scope.organization_id,
        id,
        archived_at: null,
        status: 'active',
      },
      select: { id: true },
    });
    if (!person) refuse('QUALIFICATION_SUBJECT_NOT_AVAILABLE');
    return person.id;
  }
  const staff = await tx.staff.findFirst({
    where: { ...scope, id, deleted_at: null, employment_status: 'active' },
    select: { user_id: true },
  });
  if (!staff?.user_id) refuse('QUALIFICATION_SUBJECT_NOT_AVAILABLE');
  return staff.user_id;
}
