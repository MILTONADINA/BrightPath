/**
 * Feature 30 FR-062: what a draft record binds. The digest is over exactly what
 * the approval later takes, so an approval of anything else finds no drafter.
 */
import { createHash } from 'node:crypto';
import { canonicalJson } from './cohort-profiles-schema';
import type { CohortProfilesLocaleAdmissionDto } from './dto/cohort-profiles-evidence.dto';
import type { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';

export type OperatorDraftKind =
  'LOCALE_EVIDENCE' | 'SIGNAL_INVENTORY' | 'RELEASE_MANIFEST';

export interface OperatorDraftContent {
  kind: OperatorDraftKind;
  content: string;
  digest: string;
}

/** What the approval check needs: the drafter to compare the approver with. */
export interface OperatorDrafterSource {
  drafterFor(
    approverId: string,
    draft: OperatorDraftContent,
  ): Promise<string | undefined>;
}

function draftOf(
  kind: OperatorDraftKind,
  content: string,
): OperatorDraftContent {
  const digest = createHash('sha256').update(content, 'utf8').digest('hex');
  return { kind, content, digest };
}

/** The approval request without its intent id, keys sorted at every depth. */
function requestContent(body: Record<string, unknown>): string {
  const { intent_id: _intent, ...rest } = body;
  void _intent;
  return canonicalJson(rest);
}

export const localeEvidenceDraft = (
  locale: string,
  dto: CohortProfilesLocaleAdmissionDto,
): OperatorDraftContent =>
  draftOf('LOCALE_EVIDENCE', requestContent({ ...dto, locale }));

export const signalInventoryDraft = (
  dto: CohortProfilesApproveSignalInventoryDto,
): OperatorDraftContent =>
  draftOf('SIGNAL_INVENTORY', requestContent({ ...dto }));

/** The signed bytes themselves: the digest release_manifests stores. */
export const releaseManifestDraft = (manifest: string): OperatorDraftContent =>
  draftOf('RELEASE_MANIFEST', manifest);
