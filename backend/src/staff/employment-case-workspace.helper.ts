import type { Tx } from './employment-appeal.helper';
import type { CaseScope } from './employment-case-role.guard';
import type { EmploymentCaseRole } from './employment-case-role.rules';
import {
  currentCaseState,
  EMPLOYMENT_CASE_EVENT_KINDS,
  EMPLOYMENT_CASE_NOTICES,
} from './employment-complaint-case.rules';

/** A caller holds staff rows in at most a few schools; bounded explicitly. */
const MAX_CALLER_SCHOOLS = 50;
/** Workspace sections are explicitly bounded; the full history is a separate read. */
const MAX_SECTION_ROWS = 20;

/**
 * Least-privilege field matrix per case role (FR-020, "fields filtered by the caller's
 * case role"). The spec names no per-field matrix, so this is the provisional minimum:
 * only the investigator sees the complainant identity; the decider and the appeal
 * reviewer see neither the allegation reference nor the complainant (open question).
 */
export const WORKSPACE_SECTIONS: Readonly<
  Record<
    EmploymentCaseRole,
    {
      allegation: boolean;
      complainant: boolean;
      findings: boolean;
      decisions: boolean;
    }
  >
> = {
  investigator: {
    allegation: true,
    complainant: true,
    findings: false,
    decisions: false,
  },
  finding_officer: {
    allegation: true,
    complainant: false,
    findings: true,
    decisions: false,
  },
  decision_maker: {
    allegation: false,
    complainant: false,
    findings: true,
    decisions: true,
  },
  appeal_reviewer: {
    allegation: false,
    complainant: false,
    findings: true,
    decisions: true,
  },
};

/** The caller's own staff rows in this tenant (id + school), bounded. */
export function callerStaffRows(tx: Tx, tenantId: string, actorUserId: string) {
  return tx.staff.findMany({
    where: { tenant_id: tenantId, user_id: actorUserId, deleted_at: null },
    select: { id: true, organization_id: true },
    orderBy: { id: 'asc' },
    take: MAX_CALLER_SCHOOLS,
  });
}

/**
 * The school of a case the caller holds a CURRENT role in, predicated on the caller's
 * own schools; null when none (the caller then gets 404).
 */
export async function caseScopeForRoleHolder(
  tx: Tx,
  tenantId: string,
  caseId: string,
  actorUserId: string,
): Promise<CaseScope | null> {
  const schools = (await callerStaffRows(tx, tenantId, actorUserId)).map(
    (row) => row.organization_id,
  );
  if (schools.length === 0) return null;
  const role = await tx.employment_case_roles.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: { in: schools },
      complaint_id: caseId,
      principal_id: actorUserId,
      revoked_at: null,
    },
    select: { organization_id: true },
  });
  return role ? { tenantId, organizationId: role.organization_id } : null;
}

/** The investigation in which the caller is the subject employee, or null. */
export async function investigationForSubject(
  tx: Tx,
  tenantId: string,
  caseId: string,
  actorUserId: string,
) {
  const rows = await callerStaffRows(tx, tenantId, actorUserId);
  if (rows.length === 0) return null;
  return tx.employment_investigations.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: { in: rows.map((row) => row.organization_id) },
      complaint_id: caseId,
      staff_id: { in: rows.map((row) => row.id) },
    },
    select: { id: true, organization_id: true },
  });
}

/** Case state per complaint from its recorded events, bounded by the event vocabulary. */
export async function caseStates(
  tx: Tx,
  tenantId: string,
  schools: readonly string[],
  complaintIds: readonly string[],
): Promise<Map<string, string>> {
  const events = complaintIds.length
    ? await tx.employment_complaint_events.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: { in: [...schools] },
          complaint_id: { in: [...complaintIds] },
        },
        select: { complaint_id: true, event_kind: true },
        take: complaintIds.length * EMPLOYMENT_CASE_EVENT_KINDS.length,
      })
    : [];
  return new Map(
    complaintIds.map((id) => [
      id,
      currentCaseState(events.filter((event) => event.complaint_id === id)),
    ]),
  );
}

/** Loads the workspace sections the role may see; every read carries tenant + school. */
export async function loadWorkspace(
  tx: Tx,
  scope: CaseScope,
  caseId: string,
  role: EmploymentCaseRole,
) {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const sections = WORKSPACE_SECTIONS[role];
  const complaint = await tx.employment_complaints.findFirst({
    where: { ...where, id: caseId },
    select: {
      id: true,
      category: true,
      received_on: true,
      allegation_ref: true,
      complainant_staff_id: true,
    },
  });
  if (!complaint) return null;
  const states = await caseStates(
    tx,
    scope.tenantId,
    [scope.organizationId],
    [caseId],
  );
  const investigation = await tx.employment_investigations.findFirst({
    where: { ...where, complaint_id: caseId },
    select: {
      id: true,
      staff_id: true,
      investigator_staff_id: true,
      created_at: true,
    },
  });
  const findings = sections.findings
    ? await tx.employment_findings.findMany({
        where: { ...where, complaint_id: caseId },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: MAX_SECTION_ROWS,
        select: {
          id: true,
          outcome: true,
          evidence_version_ref: true,
          notice_ref: true,
          supersedes_finding_id: true,
          recorded_at: true,
        },
      })
    : null;
  const decisions = sections.decisions
    ? await tx.employment_decisions.findMany({
        where: { ...where, complaint_id: caseId },
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: MAX_SECTION_ROWS,
        select: {
          id: true,
          decision_kind: true,
          effective_at: true,
          created_at: true,
        },
      })
    : null;
  return {
    id: complaint.id,
    state: states.get(caseId) ?? 'received',
    category: complaint.category,
    received_on: complaint.received_on,
    my_role: role,
    notices: EMPLOYMENT_CASE_NOTICES,
    allegation_ref: sections.allegation ? complaint.allegation_ref : null,
    complainant_staff_id: sections.complainant
      ? complaint.complainant_staff_id
      : null,
    investigation: investigation
      ? {
          id: investigation.id,
          subject_staff_id: investigation.staff_id,
          investigator_staff_id: investigation.investigator_staff_id,
          opened_at: investigation.created_at,
        }
      : null,
    findings,
    decisions,
  };
}
