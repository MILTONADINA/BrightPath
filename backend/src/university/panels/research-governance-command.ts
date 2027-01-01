import { BadRequestException } from '@nestjs/common';
import { RESEARCH_CAPABILITY_IDS } from '../../common/capabilities/research-supervision.capabilities';

export const GOVERNANCE_OPERATIONS = {
  appoint: 'research.panel.appoint',
  end: 'research.panel.end',
  issue: 'research.capability.issue',
  revoke: 'research.capability.revoke',
} as const;

export interface ResearchGovernanceCommand {
  action: keyof typeof GOVERNANCE_OPERATIONS;
  organizationId: string;
  subjectUserId: string;
  intentId: string;
  reason: string;
  evidence: string;
  provenance: string;
  validFrom: Date;
  validTo: Date;
  projectId?: string;
  capability?: string;
  supersedesId?: string;
  /** Ending only: a panel or grant row recorded outside this ledger. */
  resourceId?: string;
}

export function validateGovernanceCommand(c: ResearchGovernanceCommand) {
  const panel = c.action === 'appoint' || c.action === 'end';
  const ending = c.action === 'end' || c.action === 'revoke';
  if (
    !Object.hasOwn(GOVERNANCE_OPERATIONS, c.action) ||
    !c.organizationId ||
    !c.subjectUserId ||
    !c.intentId ||
    !c.reason.trim() ||
    !c.evidence.trim() ||
    !c.provenance.trim() ||
    !Number.isFinite(c.validFrom.getTime()) ||
    !Number.isFinite(c.validTo.getTime()) ||
    c.validTo <= c.validFrom ||
    (panel ? !c.projectId || !!c.capability : !!c.projectId) ||
    (!panel &&
      !RESEARCH_CAPABILITY_IDS.some((value) => value === c.capability)) ||
    // An ending names exactly one base; a new decision names none.
    Number(!!c.supersedesId) + Number(!!c.resourceId) !== Number(ending)
  ) {
    throw new BadRequestException({
      code: 'RESEARCH_GOVERNANCE_INPUT_INVALID',
    });
  }
}

/** Exact content binding, not a caller-provided digest or authorization input. */
export function governanceContent(c: ResearchGovernanceCommand): string {
  return JSON.stringify([
    c.action,
    c.organizationId,
    c.subjectUserId,
    c.reason,
    c.evidence,
    c.provenance,
    c.validFrom.toISOString(),
    c.validTo.toISOString(),
    c.projectId ?? null,
    c.capability ?? null,
    c.supersedesId ?? null,
    c.resourceId ?? null,
  ]);
}
