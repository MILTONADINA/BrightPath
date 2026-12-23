/**
 * Feature 41 FR-009d (PROVISIONAL, ledger BM-126): what a non-restricted stack
 * may show of the pending hire act. Presentation only: the guard decides every
 * request, and both ask the same function.
 */
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';
import {
  holdsHiringAuthority,
  type HiringClient,
} from './hire-existing-member.authority';

/** PENDING REGISTRATION (ledger BM-070): no register row names it yet. */
export const HIRING_PENDING_IDS = ['BP-EMPLOYMENT-HIRE-001'] as const;

const restricted = () => isReleaseRestrictedRuntime(process.env);

/** The vocabulary entries; none in a release-restricted runtime. */
export function hiringVocabulary(): string[] {
  return restricted() ? [] : [...HIRING_PENDING_IDS];
}

/** The ids the person is answered at the school the session acts in. */
export async function hiringPublishedTo(
  client: HiringClient,
  tenantId: string,
  actingSchoolId: string | null,
  actorId: string,
): Promise<string[]> {
  if (!actingSchoolId || restricted()) return [];
  const holds = await holdsHiringAuthority(client, {
    tenantId,
    organizationId: actingSchoolId,
    actorId,
  });
  return holds ? [...HIRING_PENDING_IDS] : [];
}
