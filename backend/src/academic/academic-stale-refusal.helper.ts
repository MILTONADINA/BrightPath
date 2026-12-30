import type { Verdict } from '../common/graph-academic-structure-policy-helper';
import type { Prisma } from '@prisma/client';
import { semanticDigest } from './academic-effect-intent.helper';
import {
  AcademicStructureRefusalException,
  toPolicyVersionDto,
} from './academic-structure.helper';
import { loadCurrentPolicy } from './assessment-policy-persistence.helper';
import type {
  AssessmentDefinitionVersionDto,
  AssessmentPolicyVersionDto,
} from './dto/academic-structure.dto';

/**
 * BPA-ACADEMIC-STRUCTURE FR-005 (INV-CONC-019, INV-CONC-008) and FR-002: a compare-and-set
 * refusal on a stale roster, assignment, assessment or policy RETAINS both the authored intent
 * and the current authorized version, and writes nothing.
 *
 * - The authored intent is the rejected request's semantic fields and its effect digest,
 *   echoed back to the caller. Nothing is persisted: the refusal is raised inside the mutation
 *   transaction before commit, so the whole transaction rolls back (provenNoEffect).
 * - The current authorized version is read by the caller INSIDE the same scoped transaction
 *   (tenant_id + school leaf predicates), after the school row lock, so it is the version the
 *   caller is authorized to see at the moment of refusal.
 * - Foreign or unknown ids never reach here: they answer the identical not-found body first.
 */

export type StaleRefusal =
  'STALE_BASE_VERSION' | 'POLICY_STALE' | 'NO_ASSIGNMENT';

export interface AuthoredIntent {
  operation: string;
  target_id: string | null;
  intent_id: string | null;
  effect_digest: string;
  fields: Record<string, unknown>;
}

export type CurrentAuthorizedVersion =
  | {
      kind: 'ASSESSMENT_DEFINITION_VERSION';
      value: AssessmentDefinitionVersionDto;
    }
  | {
      kind: 'ASSESSMENT_POLICY_VERSION';
      value: AssessmentPolicyVersionDto | null;
    }
  | { kind: 'ASSIGNMENT'; value: { live: boolean } };

/** Echo of the refused request: semantic fields and digest. Never persisted. */
export function authoredIntentOf(
  operation: string,
  targetId: string | null,
  body: object,
): AuthoredIntent {
  const fields = JSON.parse(JSON.stringify(body ?? {})) as Record<
    string,
    unknown
  >;
  const intentId =
    typeof fields.intent_id === 'string' ? fields.intent_id : null;
  return {
    operation,
    target_id: targetId,
    intent_id: intentId,
    effect_digest: semanticDigest(operation, targetId, body),
    fields,
  };
}

/** A stale refusal with the retained-intent body; still a proven no-effect refusal. */
export class AcademicStaleRefusalException extends AcademicStructureRefusalException {
  constructor(
    refusal: StaleRefusal,
    public readonly authoredIntent: AuthoredIntent,
    public readonly currentVersion: CurrentAuthorizedVersion,
  ) {
    super(refusal, {
      written: false,
      authored_intent: authoredIntent,
      current_version: currentVersion,
    });
  }
}

/** Lazy readers of the current authorized versions, each run inside the caller's transaction. */
export interface CurrentVersionReaders {
  definition?: () => Promise<AssessmentDefinitionVersionDto>;
  policy?: () => Promise<AssessmentPolicyVersionDto | null>;
}

/**
 * Returns the verdict value, or throws. A STALE_BASE_VERSION or POLICY_STALE refusal with a
 * matching reader becomes a retained-intent refusal; any other refusal is thrown unchanged.
 */
export async function throwIfStaleOrRefused<T>(
  verdict: Verdict<T>,
  authored: AuthoredIntent,
  readers: CurrentVersionReaders,
): Promise<T> {
  if (verdict.ok) return verdict.value;
  const refusal = verdict.refusal;
  if (refusal === 'STALE_BASE_VERSION' && readers.definition) {
    throw new AcademicStaleRefusalException(refusal, authored, {
      kind: 'ASSESSMENT_DEFINITION_VERSION',
      value: await readers.definition(),
    });
  }
  if (
    (refusal === 'POLICY_STALE' || refusal === 'STALE_BASE_VERSION') &&
    readers.policy
  ) {
    throw new AcademicStaleRefusalException(refusal, authored, {
      kind: 'ASSESSMENT_POLICY_VERSION',
      value: await readers.policy(),
    });
  }
  throw new AcademicStructureRefusalException(refusal);
}

/** Direct form for a stale decision that is not a pure-helper verdict. */
export async function throwStalePolicy(
  refusal: 'STALE_BASE_VERSION' | 'POLICY_STALE',
  authored: AuthoredIntent,
  policy: () => Promise<AssessmentPolicyVersionDto | null>,
): Promise<never> {
  throw new AcademicStaleRefusalException(refusal, authored, {
    kind: 'ASSESSMENT_POLICY_VERSION',
    value: await policy(),
  });
}

/** The school's current policy version as its DTO, read on the caller's transaction (or null). */
export async function currentPolicyDto(
  tx: Pick<Prisma.TransactionClient, 'assessment_policy_versions'>,
  tenantId: string,
  organizationId: string,
): Promise<AssessmentPolicyVersionDto | null> {
  const row = await loadCurrentPolicy(tx, tenantId, organizationId);
  return row ? toPolicyVersionDto(row) : null;
}
