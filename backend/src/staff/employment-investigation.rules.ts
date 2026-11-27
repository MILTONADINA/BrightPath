import { UnprocessableEntityException } from '@nestjs/common';

/** Kinds of attributable record an investigation holds (feature-16 FR-011). */
export const EVIDENCE_ITEM_KINDS = [
  'evidence',
  'employee_response',
  'accommodation',
] as const;
export type EvidenceItemKind = (typeof EVIDENCE_ITEM_KINDS)[number];

/**
 * Effect-time conflict check (FR-011, FR-020): the investigator and the actor who opens
 * the investigation may not be the complainant or the employee under investigation.
 * Role labels never make this pass.
 */
export function assertInvestigatorNotConflicted(input: {
  investigatorStaffId: string;
  actorStaffId: string | null;
  subjectStaffId: string;
  complainantStaffId: string;
}): void {
  const conflicted = [input.investigatorStaffId, input.actorStaffId].some(
    (staffId) =>
      staffId !== null &&
      (staffId === input.subjectStaffId ||
        staffId === input.complainantStaffId),
  );
  if (conflicted) {
    throw new UnprocessableEntityException({
      code: 'INVESTIGATOR_CONFLICTED',
      message:
        'The investigator has a conflict with this case and cannot open or conduct the investigation',
    });
  }
}
