import {
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  assignWithinWorkload,
  type WorkloadAssignment,
  type WorkloadRule,
} from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

export interface LecturerAssignmentResult {
  status: 'assigned' | 'replayed' | 'ended' | 'already_ended';
  assignment_id: string;
  staff_id: string;
  offering_id: string;
  rule_version: number;
}

export function lecturerResult(
  row: {
    id: string;
    staff_id: string;
    offering_id: string;
    rule_version: number;
  },
  status: LecturerAssignmentResult['status'],
): LecturerAssignmentResult {
  return {
    status,
    assignment_id: row.id,
    staff_id: row.staff_id,
    offering_id: row.offering_id,
    rule_version: row.rule_version,
  };
}

/** Runs one Serializable transaction; a serialization failure becomes a coded 409. */
export async function runSerializable<T>(
  prisma: PrismaService,
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  try {
    return await prisma.$transaction(fn, {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === 'P2034' || error.code === 'P2002')
    ) {
      throw new ConflictException({
        code: 'LECTURER_ASSIGNMENT_CHANGED_CONCURRENTLY',
        message: 'The assignments changed concurrently; re-read and retry',
      });
    }
    throw error;
  }
}

export function requireLecturerScope(
  context: UniversityAuthorizationContext,
  organizationId: string,
): void {
  if (!scopeCoversOrganization(context.organizationScope, organizationId)) {
    throw new ForbiddenException({
      code: 'LECTURER_ASSIGNMENT_SCHOOL_SCOPE_REFUSED',
      message: 'Your role is not scoped to this school',
    });
  }
}

export async function auditLecturerAssignment(
  tx: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  organizationId: string,
  action: 'assigned' | 'ended',
  id: string,
  changes: Prisma.InputJsonObject,
): Promise<void> {
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: context.tenantId,
      user_id: context.userId,
      action: `tertiary.lecturer_assignment.${action}`,
      resource_type: 'tertiary_lecturer_assignment',
      resource_id: id,
      school_id: organizationId,
      changes,
      status: 'success',
    },
  });
}

/** The workload verdict over every current assignment, as a coded refusal. */
export function assertWithinWorkload(
  current: WorkloadAssignment[],
  next: WorkloadAssignment,
  rule: WorkloadRule,
  override?: { ruleVersion: number; authorised: boolean },
): void {
  const verdict = assignWithinWorkload(current, next, rule, override);
  if (verdict.status === 'assigned') return;
  throw verdict.reason === 'rule_unconfigured'
    ? new UnprocessableEntityException({
        code: 'WORKLOAD_RULE_UNCONFIGURED',
        message: 'No workload rule version is configured for this school',
      })
    : new ConflictException({
        code: 'LECTURER_WORKLOAD_LIMIT',
        message:
          'The assignment exceeds the effective workload rule; a versioned authorised override is required',
      });
}
