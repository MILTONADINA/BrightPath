import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import type { Tx } from './employment-appeal.helper';
import { deciderAuthorityCurrent } from './employment-decision-gates.helper';
import {
  CASE_ROLE_SELECT,
  type CaseScope,
  loadCaseConflictFacts,
} from './employment-case-role.guard';
import {
  caseNotFound,
  caseRoleConflict,
  caseRoleProjection,
  conflictedActor,
  intentReusedWithDifferentRequest,
  sameAssignment,
} from './employment-case-role.rules';
import { EmploymentCaseRoleAssignDto } from './dto/employment-case-role.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};

/**
 * feature-16 FR-020: assign an explicit case-level role. The route capability
 * (employment.case.assign) is re-checked as CURRENT authority for the case school
 * inside the transaction; the assigner and the assignee are both conflict-checked at
 * effect time; the role row and a value-free audit fact commit together. Assigning a
 * role advances no case state (FR-021).
 */
@Injectable()
export class EmploymentCaseRoleService {
  constructor(private prisma: PrismaService) {}

  assign(
    complaintId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentCaseRoleAssignDto,
    actorUserId: string,
  ) {
    return this.run((tx) =>
      this.assignInTransaction(
        tx,
        complaintId,
        tenantId,
        scope,
        dto,
        actorUserId,
      ),
    );
  }

  private async assignInTransaction(
    tx: Tx,
    complaintId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentCaseRoleAssignDto,
    actorUserId: string,
  ) {
    const complaint = await tx.employment_complaints.findFirst({
      where: {
        id: complaintId,
        tenant_id: tenantId,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
      select: { id: true, organization_id: true, complainant_staff_id: true },
    });
    if (!complaint) caseNotFound();
    const caseScope: CaseScope = {
      tenantId,
      organizationId: complaint.organization_id,
    };
    const where = {
      tenant_id: tenantId,
      organization_id: complaint.organization_id,
    };

    const replay = await tx.employment_case_roles.findFirst({
      where: { ...where, intent_id: dto.intent_id },
      select: { ...CASE_ROLE_SELECT, reason: true },
    });
    if (replay) {
      if (!sameAssignment(replay, { ...dto, complaintId: complaint.id })) {
        intentReusedWithDifferentRequest();
      }
      return caseRoleProjection(replay);
    }

    const current = await deciderAuthorityCurrent(
      tx,
      tenantId,
      complaint.organization_id,
      actorUserId,
      'employment.case.assign',
    );
    if (!current) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'The case assignment authority is no longer current for this school',
      );
    }
    if (dto.principal_id === actorUserId) conflictedActor('self_assignment');

    // The assigner must not be a party to the case either (named party or subject).
    const assignerFacts = await loadCaseConflictFacts(
      tx,
      caseScope,
      complaint,
      actorUserId,
    );
    const assignerConflict = caseRoleConflict(dto.role, {
      ...assignerFacts,
      isDecider: false,
    });
    if (assignerConflict) conflictedActor(assignerConflict);

    const assignee = await tx.staff.findFirst({
      where: { ...where, user_id: dto.principal_id, deleted_at: null },
      select: { id: true },
    });
    if (!assignee) {
      throw new DomainException(
        ErrorCode.EMPLOYMENT_RECORD_NOT_FOUND,
        'The assignee is not a staff member of this school',
      );
    }
    const held = await tx.employment_case_roles.findFirst({
      where: {
        ...where,
        complaint_id: complaint.id,
        principal_id: dto.principal_id,
        revoked_at: null,
      },
      select: { id: true },
    });
    if (held) conflictedActor('holds_other_role');
    const facts = await loadCaseConflictFacts(
      tx,
      caseScope,
      complaint,
      dto.principal_id,
    );
    const reason = caseRoleConflict(dto.role, facts);
    if (reason) conflictedActor(reason);

    const row = await tx.employment_case_roles.create({
      data: {
        ...where,
        complaint_id: complaint.id,
        principal_id: dto.principal_id,
        role: dto.role,
        reason: dto.reason,
        intent_id: dto.intent_id,
        assigned_by: actorUserId,
      },
      select: CASE_ROLE_SELECT,
    });
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: 'employment_case_role.assigned',
        resource_type: 'employment_complaint',
        resource_id: complaint.id,
        school_id: complaint.organization_id,
        // Value-free audit fact (FR-023): the role name only, never the reason.
        changes: { role: dto.role, version: '1' },
        status: 'success',
      },
    });
    return caseRoleProjection(row);
  }

  private async run<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work, SERIALIZABLE);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        // A concurrent duplicate: the same intent or a second current role.
        throw new DomainException(
          ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
          'This case role was recorded concurrently; retry to read the stored result',
        );
      }
      throw error;
    }
  }
}
