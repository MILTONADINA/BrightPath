import { ForbiddenException } from '@nestjs/common';
import type { registration_preparation_cases } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED } from '../common/capabilities/institution-model-tertiary.capabilities';
import { PREPARATION_ONLY_LABEL } from './dto/university-professional-registration.dto';
import type {
  EvidenceVerification,
  EvidenceVerificationState,
  RegistrationPreparationAuthority,
  RegulatorChecklist,
} from './university-tertiary-ports';
import type { TertiaryLeafScope } from './university-tertiary-scope.helper';

/**
 * features/feature-62 FR-019 / US-62.8: rules for professional-registration
 * PREPARATION. The readiness projection is labelled preparation only; it never
 * submits to a regulator, establishes eligibility or registration, or verifies
 * or grants a licence. Pending, expired, disputed and unverified evidence never
 * satisfies a required verified item.
 */

/** O-62-5: the operation answers the registered disabled response first. */
export function assertRegistrationPreparationEnabled(
  enabled: boolean = PROFESSIONAL_REGISTRATION_PREPARATION_ENABLED,
): void {
  if (!enabled)
    throw new DomainException(
      ErrorCode.RELEASE_OPERATION_DISABLED,
      'This operation is not enabled',
    );
}

export async function requirePreparer(
  authority: RegistrationPreparationAuthority,
  scope: TertiaryLeafScope,
  learnerStudentId: string,
) {
  let preparer: Awaited<
    ReturnType<RegistrationPreparationAuthority['preparerKind']>
  > = null;
  try {
    preparer = await authority.preparerKind(
      scope.tenantId,
      scope.organizationId,
      scope.actorId,
      learnerStudentId,
    );
  } catch {
    preparer = null;
  }
  if (!preparer)
    throw new ForbiddenException(
      'Only the learner or a current delegated advisor may prepare this case',
    );
  return preparer;
}

export async function requireChecklist(
  authority: RegistrationPreparationAuthority,
  regulatorRef: string,
  jurisdictionCode: string,
  routeRef: string,
): Promise<RegulatorChecklist> {
  let checklist: RegulatorChecklist | null = null;
  try {
    checklist = await authority.checklist(
      regulatorRef,
      jurisdictionCode,
      routeRef,
    );
  } catch {
    checklist = null;
  }
  if (!checklist || checklist.items.length === 0)
    throw new DomainException(
      ErrorCode.TERTIARY_REGISTRATION_CHECKLIST_MISSING,
      'No effective checklist exists for this regulator, jurisdiction and route',
    );
  return checklist;
}

/**
 * Server-derived verification. An uploaded document or elapsed placement dates
 * are recorded but stay unverified; a verified record past its expiry is expired.
 */
export async function deriveVerification(
  authority: RegistrationPreparationAuthority,
  scope: TertiaryLeafScope,
  learnerStudentId: string,
  source: string,
  evidenceRef: string,
  now: Date,
): Promise<EvidenceVerification> {
  const unverified: EvidenceVerification = {
    state: 'unverified',
    sourceRef: null,
    verifiedAt: null,
    expiresAt: null,
  };
  if (source !== 'institution_record') return unverified;
  let verification = unverified;
  try {
    verification = await authority.verify(
      scope.tenantId,
      scope.organizationId,
      learnerStudentId,
      evidenceRef,
    );
  } catch {
    return unverified;
  }
  if (verification.state === 'verified') {
    if (!verification.sourceRef || !verification.verifiedAt) return unverified;
    if (verification.expiresAt && verification.expiresAt <= now)
      return { ...verification, state: 'expired' };
  }
  return verification;
}

type ItemRow = {
  id: string;
  item_key: string;
  item_label: string;
  requires_verified: boolean;
  sort_order: number;
};
type BindingRow = {
  id: string;
  checklist_item_id: string;
  verification_state: string;
  expires_at: Date | null;
  supersedes_id: string | null;
};
type CaseRow = registration_preparation_cases;

function itemState(
  binding: BindingRow | undefined,
  now: Date,
): EvidenceVerificationState | 'missing' {
  if (!binding) return 'missing';
  const state = binding.verification_state as EvidenceVerificationState;
  if (state === 'verified' && binding.expires_at && binding.expires_at <= now)
    return 'expired';
  return state;
}

/** The labelled preparation-readiness projection. */
export function readinessProjection(
  caseRow: CaseRow,
  items: ItemRow[],
  bindings: BindingRow[],
  currentChecklist: RegulatorChecklist | null,
  now: Date,
) {
  const superseded = new Set(
    bindings.map((b) => b.supersedes_id).filter(Boolean),
  );
  const current = new Map<string, BindingRow>();
  for (const binding of bindings)
    if (!superseded.has(binding.id) && !current.has(binding.checklist_item_id))
      current.set(binding.checklist_item_id, binding);
  const projected = [...items]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((item) => {
      const binding = current.get(item.id);
      const state = itemState(binding, now);
      const satisfied = item.requires_verified
        ? state === 'verified'
        : state !== 'missing' && state !== 'disputed' && state !== 'expired';
      return {
        checklist_item_id: item.id,
        item_key: item.item_key,
        label: item.item_label,
        state,
        requires_verified: item.requires_verified,
        satisfied,
        binding_id: binding?.id ?? null,
      };
    });
  const checklistChanged =
    currentChecklist?.checklistVersionRef !== caseRow.checklist_version_ref;
  const stale = caseRow.state === 'stale' || checklistChanged;
  return {
    label: PREPARATION_ONLY_LABEL,
    case_id: caseRow.id,
    case_version_no: caseRow.version_no,
    regulator_ref: caseRow.regulator_ref,
    jurisdiction_code: caseRow.jurisdiction_code,
    route_ref: caseRow.route_ref,
    checklist_version_ref: caseRow.checklist_version_ref,
    current_checklist_version_ref:
      currentChecklist?.checklistVersionRef ?? null,
    stale,
    stale_reason:
      caseRow.stale_reason ?? (checklistChanged ? 'checklist_changed' : null),
    preparation_ready: !stale && projected.every((item) => item.satisfied),
    submitted_to_regulator: false as const,
    items: projected,
  };
}

export function caseView(row: CaseRow) {
  return {
    id: row.id,
    stable_id: row.stable_id,
    version_no: row.version_no,
    supersedes_id: row.supersedes_id,
    regulator_ref: row.regulator_ref,
    jurisdiction_code: row.jurisdiction_code,
    route_ref: row.route_ref,
    checklist_version_ref: row.checklist_version_ref,
    state: row.state,
    stale_reason: row.stale_reason,
    label: PREPARATION_ONLY_LABEL,
  };
}

export function bindingView(row: BindingRow & { evidence_source: string }) {
  return {
    id: row.id,
    checklist_item_id: row.checklist_item_id,
    evidence_source: row.evidence_source,
    verification_state: row.verification_state,
    supersedes_id: row.supersedes_id,
    expires_at: row.expires_at ? row.expires_at.toISOString() : null,
  };
}
