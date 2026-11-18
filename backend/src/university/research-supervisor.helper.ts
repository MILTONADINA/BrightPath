import { createHash } from 'crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type SupervisionRefusalCode,
  type SupervisionRule,
  type SupervisionVerdict,
} from './research-supervision-eligibility.helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';

/** Row shape of supervision_rules as read by the service. */
export interface SupervisionRuleRow {
  version: number;
  qualifications: string[];
  capacity: number | null;
  co_supervisor_allowed: boolean;
  requires_proposal_review: boolean;
  valid_from: Date;
  valid_to: Date | null;
}

export interface SupervisorAssignmentRow {
  id: string;
  project_id: string;
  supervisor_id: string;
  role: string;
  valid_from: Date;
  valid_to: Date | null;
  rule_version: number;
  proposal_version: number;
  recorded_at?: Date;
  created_at: Date;
  intent_digest: string;
}

export function supervisorDigest(
  projectId: string,
  dto: AssignSupervisorDto,
): string {
  const canonical = JSON.stringify([
    projectId,
    dto.supervisor_id,
    dto.role,
    dto.proposal_version,
    dto.reason,
  ]);
  return createHash('sha256').update(canonical).digest('hex');
}

export function supervisorAssignmentView(row: SupervisorAssignmentRow) {
  return {
    id: row.id,
    project_id: row.project_id,
    supervisor_id: row.supervisor_id,
    role: row.role,
    valid_from: row.valid_from,
    valid_to: row.valid_to,
    rule_version: row.rule_version,
    proposal_version: row.proposal_version,
  };
}

/** Maps a stored rule row to the pure rule; a null row means no rule is configured. */
export function toSupervisionRule(
  row: SupervisionRuleRow | null,
  programmeId: string,
): SupervisionRule | null {
  if (row === null) return null;
  return {
    version: String(row.version),
    programmeId,
    validFrom: row.valid_from.getTime(),
    validTo: row.valid_to === null ? null : row.valid_to.getTime(),
    requiredQualifications: row.qualifications,
    capacity: row.capacity,
    requiresProposalReview: row.requires_proposal_review,
    coSupervisorAllowed: row.co_supervisor_allowed,
  };
}

export function supervisionDenial(
  verdict: Extract<SupervisionVerdict, { ok: false }>,
): DomainException {
  const codes: Record<SupervisionRefusalCode, ErrorCode> = {
    RULE_NOT_CONFIGURED: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
    SUPERVISOR_NOT_ELIGIBLE: ErrorCode.RESEARCH_SUPERVISOR_NOT_ELIGIBLE,
    CONFLICT_OF_INTEREST: ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
    CAPACITY_EXCEEDED: ErrorCode.RESEARCH_CAPACITY_EXCEEDED,
    AUTHORITY_MISSING: ErrorCode.RESEARCH_AUTHORITY_MISSING,
  };
  return new DomainException(
    codes[verdict.code],
    'The supervisor assignment is refused',
    {
      pendingDecision: verdict.pendingDecision,
      continuityRequired: verdict.continuityRequired,
    },
  );
}
