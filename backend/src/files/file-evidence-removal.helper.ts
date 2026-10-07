import {
  FileBinding,
  FileRecordsClient,
  keyHasCanonicalRecord,
  retireBoundEvidence,
} from './file-binding.helper';
import { isLegacyEvidenceKey } from './file-evidence-links.helper';

/**
 * What a business delete may do with the bytes behind one stored key,
 * decided inside the delete transaction (INV-STORAGE-006):
 *  - `retired`      the canonical record bound to this business row (or its
 *                   uploader's pre-binding record) was soft-deleted with the
 *                   row; the retention reaper owns the bytes;
 *  - `purge-legacy` no record claims the key, it has the retired writer's
 *                   exact shape, and no other business row still references
 *                   it, so the caller purges it fail-closed;
 *  - `keep-bytes`   another record owns the key, another business row still
 *                   references it, it has an unknown shape, or there is no
 *                   key: its bytes MUST NOT be purged here.
 */
export type EvidenceRemoval = 'retired' | 'purge-legacy' | 'keep-bytes';

export interface PlanEvidenceRemovalInput {
  tenantId: string;
  key: string | null | undefined;
  binding: FileBinding;
  legacyPrefix: string;
  /** The business row's uploader: admits an unbound pre-binding record. */
  uploaderId?: string | null;
  /**
   * Required where the legacy key shape names no resource: whether any OTHER
   * business row still references this legacy object. Asked only right
   * before a purge; a referenced object's bytes are kept.
   */
  referencedElsewhere?: (key: string) => Promise<boolean>;
}

export async function planEvidenceRemoval(
  tx: FileRecordsClient,
  input: PlanEvidenceRemovalInput,
): Promise<EvidenceRemoval> {
  if (await retireBoundEvidence(tx, input)) return 'retired';
  if (!input.key) return 'keep-bytes';
  if (await keyHasCanonicalRecord(tx, input.tenantId, input.key)) {
    return 'keep-bytes';
  }
  if (!isLegacyEvidenceKey(input.key, input.tenantId, input.legacyPrefix)) {
    return 'keep-bytes';
  }
  if (
    input.referencedElsewhere &&
    (await input.referencedElsewhere(input.key))
  ) {
    return 'keep-bytes';
  }
  return 'purge-legacy';
}
