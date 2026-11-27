import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { Tx } from './employment-appeal.helper';

/** Value-free audit row: never the summary, route or reason text (FR-023). */
export function safeguardingAudit(
  tx: Tx,
  scope: { tenant_id: string; organization_id: string },
  actorUserId: string,
  action: string,
  staffId: string,
  changes: Record<string, string>,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: scope.tenant_id,
      user_id: actorUserId,
      action,
      resource_type: 'staff',
      resource_id: staffId,
      school_id: scope.organization_id,
      changes,
      status: 'success',
    },
  });
}

/**
 * Urgency the reporter chooses for a safeguarding report (feature-16 FR-016). The
 * value is shown to the separately authorized human; it never routes, notifies or
 * escalates anything by itself.
 */
export const SAFEGUARDING_URGENCIES = ['routine', 'urgent'] as const;
export type SafeguardingUrgency = (typeof SAFEGUARDING_URGENCIES)[number];

/** Report status visible to the reporter: the only field the reporter projection has. */
export type SafeguardingReportStatus = 'received' | 'escalated';

/**
 * Recording a report or an escalation contacts no external authority and calls no
 * provider (FR-016). Returned with every write so the absence is explicit.
 */
export const SAFEGUARDING_RECORD_EFFECT = {
  externalAuthorityContacted: false,
  providerCalled: false,
  complaintCreated: false,
} as const;

/** The reporter's projection: id and status only (US-16.1). */
export function reporterProjection(
  report: { id: string },
  escalated: boolean,
): { id: string; status: SafeguardingReportStatus } {
  return { id: report.id, status: escalated ? 'escalated' : 'received' };
}

/**
 * Escalation is a separate human act (FR-016, FR-021): the reporter cannot escalate
 * their own report, so intake and escalation always have distinct actors.
 */
export function assertEscalatorIsNotReporter(
  escalatorUserId: string,
  reporterUserId: string,
): void {
  if (escalatorUserId === reporterUserId) {
    throw new DomainException(
      ErrorCode.EMPLOYMENT_ACTOR_CONFLICTED,
      'A safeguarding escalation is recorded by a separately authorized person, not the reporter',
    );
  }
}

/** Evidence custody is recorded as a pair, or not at all. */
export function custodyColumns(input: {
  evidence_custody_ref?: string;
  evidence_custodian_user_id?: string;
}): {
  evidence_custody_ref: string | null;
  evidence_custodian_user_id: string | null;
} {
  const ref = input.evidence_custody_ref ?? null;
  const custodian = input.evidence_custodian_user_id ?? null;
  if ((ref === null) !== (custodian === null)) {
    throw new DomainException(
      ErrorCode.VALIDATION_FIELD_INVALID,
      'Evidence custody needs both the custody reference and the custodian',
    );
  }
  return { evidence_custody_ref: ref, evidence_custodian_user_id: custodian };
}
