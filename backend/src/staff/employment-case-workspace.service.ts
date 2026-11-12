import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { Tx } from './employment-appeal.helper';
import { evaluateCaseRole, requireCurrentCaseRole } from './employment-case-role.guard';
import {
  caseNotFound,
  EMPLOYMENT_CASE_ROLES,
  type EmploymentCaseRole,
} from './employment-case-role.rules';
import {
  callerStaffRows,
  caseScopeForRoleHolder,
  caseStates,
  investigationForSubject,
  loadWorkspace,
} from './employment-case-workspace.helper';
import { EmploymentCaseWorkspacePageQueryDto } from './dto/employment-case-workspace.dto';

const DEFAULT_LIMIT = 25;

/**
 * feature-16 FR-020 case reads. Access comes only from a CURRENT case role re-read in
 * the same transaction as the data (plus the derived subject and complainant
 * relationships for their own narrow projections). A role label never grants access;
 * absence, revocation or a conflict all answer 404. Reads write nothing.
 */
@Injectable()
export class EmploymentCaseWorkspaceService {
  constructor(private prisma: PrismaService) {}

  /** GET employment-complaints/:id/workspace: fields filtered by the caller's role. */
  workspace(caseId: string, tenantId: string, actorUserId: string) {
    return this.prisma.$transaction(async (tx) => {
      const scope = await caseScopeForRoleHolder(tx, tenantId, caseId, actorUserId);
      if (!scope) caseNotFound();
      const { role } = await requireCurrentCaseRole(
        tx,
        scope,
        caseId,
        actorUserId,
        EMPLOYMENT_CASE_ROLES,
        'not_found',
      );
      const workspace = await loadWorkspace(tx, scope, caseId, role.role as EmploymentCaseRole);
      if (!workspace) caseNotFound();
      return workspace;
    });
  }

  /**
   * GET employment-complaints/:id/evidence: a current case-role holder sees the
   * investigation's items (the role set is the access list until a per-item list is
   * specified); the subject employee sees only items flagged disclosable_to_subject.
   */
  evidence(
    caseId: string,
    tenantId: string,
    actorUserId: string,
    query: EmploymentCaseWorkspacePageQueryDto,
  ) {
    const limit = query.limit ?? DEFAULT_LIMIT;
    return this.prisma.$transaction(async (tx) => {
      const access = await this.evidenceAccess(tx, tenantId, caseId, actorUserId);
      if (!access) caseNotFound();
      if (!access.investigationId) return toCursorPage([], limit, 0);
      const where = {
        tenant_id: tenantId,
        organization_id: access.organizationId,
        investigation_id: access.investigationId,
        ...(access.subjectOnly ? { disclosable_to_subject: true } : {}),
      };
      const rows = await tx.employment_evidence_items.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
        select: {
          id: true,
          item_kind: true,
          evidence_version_ref: true,
          provenance_ref: true,
          disclosable_to_subject: true,
          recorded_by: true,
          created_at: true,
        },
      });
      const total = await tx.employment_evidence_items.count({ where });
      const page = toCursorPage(rows, limit, total);
      return {
        data: page.data.map((row) => ({
          ...row,
          recorded_by: access.subjectOnly ? null : row.recorded_by,
        })),
        meta: page.meta,
      };
    });
  }

  /** GET employment-complaints/mine: the complainant's own cases, status only. */
  mine(tenantId: string, actorUserId: string, query: EmploymentCaseWorkspacePageQueryDto) {
    const limit = query.limit ?? DEFAULT_LIMIT;
    return this.prisma.$transaction(async (tx) => {
      const staff = await callerStaffRows(tx, tenantId, actorUserId);
      if (staff.length === 0) return toCursorPage([], limit, 0);
      const schools = [...new Set(staff.map((row) => row.organization_id))];
      const where = {
        tenant_id: tenantId,
        organization_id: { in: schools },
        complainant_staff_id: { in: staff.map((row) => row.id) },
      };
      const rows = await tx.employment_complaints.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.cursor)),
        select: { id: true, received_on: true, created_at: true },
      });
      const total = await tx.employment_complaints.count({ where });
      const page = toCursorPage(rows, limit, total);
      const states = await caseStates(
        tx,
        tenantId,
        schools,
        page.data.map((row) => row.id),
      );
      return {
        data: page.data.map((row) => ({
          id: row.id,
          state: states.get(row.id) ?? 'received',
          received_on: row.received_on,
        })),
        meta: page.meta,
      };
    });
  }

  private async evidenceAccess(
    tx: Tx,
    tenantId: string,
    caseId: string,
    actorUserId: string,
  ): Promise<{
    organizationId: string;
    investigationId: string | null;
    subjectOnly: boolean;
  } | null> {
    const scope = await caseScopeForRoleHolder(tx, tenantId, caseId, actorUserId);
    if (scope) {
      const role = await evaluateCaseRole(tx, scope, caseId, actorUserId, EMPLOYMENT_CASE_ROLES);
      if (role.status === 'current') {
        const investigation = await tx.employment_investigations.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: scope.organizationId,
            complaint_id: caseId,
          },
          select: { id: true },
        });
        return {
          organizationId: scope.organizationId,
          investigationId: investigation?.id ?? null,
          subjectOnly: false,
        };
      }
    }
    const subject = await investigationForSubject(tx, tenantId, caseId, actorUserId);
    if (!subject) return null;
    return {
      organizationId: subject.organization_id,
      investigationId: subject.id,
      subjectOnly: true,
    };
  }
}
