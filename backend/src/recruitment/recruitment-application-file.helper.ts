import type { RecruitmentFileContract } from './recruitment-file-contract';
import { fileReferenceUsable } from './recruitment-policy.helper';
import { recruitmentRefusal } from './recruitment-refusal.helper';
import type { RequisitionActor } from './recruitment-requisition-model.helper';

/**
 * FR-013: the only file reference an application carries is `cv_file_ref`. It
 * is accepted only while the separate file contract reports it authorized and
 * usable for this tenant and school; anything else is refused before a write.
 */
export async function assertFileReferencesUsable(
  files: RecruitmentFileContract,
  actor: RequisitionActor,
  organizationId: string,
  fields: Record<string, unknown>,
): Promise<void> {
  const reference = fields.cv_file_ref;
  if (reference === undefined || reference === null || reference === '') return;
  const state =
    typeof reference === 'string'
      ? await files.usability(actor.tenantId, organizationId, reference)
      : { authorized: false, status: 'invalid' };
  const verdict = fileReferenceUsable(state);
  if (!verdict.ok) throw recruitmentRefusal(verdict);
}
