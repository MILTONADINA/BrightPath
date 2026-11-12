/**
 * Feature 41 FR-008 wiring for alumni in-kind contributions: an accepted
 * in-kind contribution is corrected through
 * POST /alumni/contributions/:id/corrections (AlumniContributionCustodyController,
 * CorrectInKindDto). The original acceptance version is retained; the
 * correction appends a linked version with a reason.
 *
 * Domain payload = the DTO fields other than intent_id and reason:
 * custody_outcome and expected_version (the compare-and-swap base). The DTO
 * has no amount, tax, receipt or status property and none is sent.
 *
 * A row is correctable only when it carries the facts of the backend
 * correction view (id of the contribution family, acceptance_version,
 * custody_outcome, state). Monetary donation rows (alumni_contributions)
 * carry none of them and offer no correction.
 */
import type { CorrectionPayload, CorrectionPriorVersion } from '@/components/corrections';

export const IN_KIND_CORRECTION_AGGREGATE = 'alumni/contributions';

/**
 * Catalogue operation id of the in-kind acceptance correction. DENY BY
 * DEFAULT: no catalogue publishes it yet (ADR-007 not accepted), so it is null
 * and the action never renders.
 */
export const IN_KIND_CORRECTION_OPERATION_ID: string | null = null;

/** CorrectInKindDto.custody_outcome. */
export const IN_KIND_CUSTODY_OUTCOMES = ['received', 'partially_received', 'not_received'] as const;
export type InKindCustodyOutcome = (typeof IN_KIND_CUSTODY_OUTCOMES)[number];

export const CUSTODY_OUTCOME_LABEL: Readonly<Record<InKindCustodyOutcome, string>> = {
  received: 'Received',
  partially_received: 'Partly received',
  not_received: 'Not received',
};

/** Family states the backend correction admits (ACCEPTED, CUSTODY_CONFIRMED, CORRECTED). */
const CORRECTABLE_STATES = ['ACCEPTED', 'CUSTODY_CONFIRMED', 'CORRECTED'] as const;

export interface CorrectableInKindAcceptance {
  familyId: string;
  acceptanceVersion: number;
  custodyOutcome: InKindCustodyOutcome;
  label?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function isInKindCustodyOutcome(value: unknown): value is InKindCustodyOutcome {
  return typeof value === 'string' && (IN_KIND_CUSTODY_OUTCOMES as readonly string[]).includes(value);
}

export function correctableInKindFrom(row: unknown, label?: string): CorrectableInKindAcceptance | null {
  if (!isRecord(row)) return null;
  const { id, acceptance_version, custody_outcome, state } = row;
  if (typeof id !== 'string' || !UUID.test(id)) return null;
  if (typeof acceptance_version !== 'number' || !Number.isInteger(acceptance_version) || acceptance_version < 1) return null;
  if (!isInKindCustodyOutcome(custody_outcome)) return null;
  if (typeof state !== 'string' || !(CORRECTABLE_STATES as readonly string[]).includes(state)) return null;
  return { familyId: id, acceptanceVersion: acceptance_version, custodyOutcome: custody_outcome, ...(label ? { label } : {}) };
}

export function inKindCorrectionPayload(
  acceptance: CorrectableInKindAcceptance,
  custodyOutcome: InKindCustodyOutcome,
): CorrectionPayload {
  return { custody_outcome: custodyOutcome, expected_version: acceptance.acceptanceVersion };
}

export function inKindPriorVersion(acceptance: CorrectableInKindAcceptance): CorrectionPriorVersion {
  return {
    versionId: `${acceptance.familyId}:${acceptance.acceptanceVersion}`,
    version: acceptance.acceptanceVersion,
    fields: [{ label: 'Custody', value: CUSTODY_OUTCOME_LABEL[acceptance.custodyOutcome] }],
  };
}

/** The acceptance after a committed correction (backend correctionView), or null if unproven. */
export function inKindAfterCorrection(
  acceptance: CorrectableInKindAcceptance,
  body: unknown,
): CorrectableInKindAcceptance | null {
  const view = isRecord(body) && isRecord(body.data) ? body.data : body;
  if (!isRecord(view) || view.id !== acceptance.familyId) return null;
  const { acceptance_version, custody_outcome } = view;
  if (typeof acceptance_version !== 'number' || !Number.isInteger(acceptance_version)) return null;
  if (acceptance_version <= acceptance.acceptanceVersion) return null;
  if (!isInKindCustodyOutcome(custody_outcome)) return null;
  return { ...acceptance, acceptanceVersion: acceptance_version, custodyOutcome: custody_outcome };
}
