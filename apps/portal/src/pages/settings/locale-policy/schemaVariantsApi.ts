import { API_OPERATIONS } from '@brightpath/shared/api';
import { isAxiosError } from 'axios';
import { backendApi } from '@/lib/backend-api';
import { localePolicyErrorKind, type LocalePolicyPage } from '@/lib/api/locale-policy';
import type { InstitutionType } from '@/pages/organization/institutions/institutionsApi';

export type VariantKind = 'curriculum' | 'calendar' | 'accreditor';
export interface SchoolVariant {
  id: string;
  kind: VariantKind;
  code: string;
  name: string;
  version: string;
  effective_from: string;
}
export interface DraftInput extends Omit<SchoolVariant, 'id'> {
  institution_types: string[];
  availability: 'admitted' | 'unavailable';
  supersedes_variant_id?: string;
  reason: string;
}
export interface VariantDraft extends Omit<DraftInput, 'supersedes_variant_id'> {
  id: string;
  drafted_by: string;
  supersedes_variant_id: string | null;
  is_newest?: boolean;
}
export interface Publication extends Pick<SchoolVariant, 'id' | 'kind' | 'code' | 'effective_from'> {
  variant_id: string;
  draft_id: string;
  decision_ref: string;
}

type Envelope<T> = T | { success: true; data: T };
async function page<T>(path: string, after?: string, organizationId?: string, limit = 25) {
  const { data } = await backendApi.get<Envelope<LocalePolicyPage<T>>>(path.replace('/api/v1', ''), {
    params: { limit, after, organization_id: organizationId },
  });
  const result = 'success' in data ? data.data : data;
  if (!Array.isArray(result.data) || !result.meta) throw new Error('Incomplete page');
  return result;
}

/** SV-9: the type the list was read for; null when the school is not classified. */
export type SchoolVariantPage = LocalePolicyPage<SchoolVariant> & { institution_type: InstitutionType | null };
export const schoolVariants = (organizationId: string, after?: string, limit?: number) =>
  page<SchoolVariant>(API_OPERATIONS.LocalePolicySchoolVariantsController_list.path, after, organizationId, limit) as
    Promise<SchoolVariantPage>;

export const NOT_CLASSIFIED_COPY =
  'This school is not classified yet. The owner of the institution picks its type under School types.';
export const drafts = (after?: string) =>
  page<VariantDraft>(API_OPERATIONS.LocalePolicyVariantLifecycleController_drafts.path, after);
export const publications = (after?: string) =>
  page<Publication>(API_OPERATIONS.LocalePolicyVariantLifecycleController_published.path, after);

export type VariantAction =
  | { draft: DraftInput; intent: string }
  | { publish: VariantDraft; decision: string; intent: string };

export async function sendVariant(action: VariantAction) {
  const path = 'draft' in action
    ? API_OPERATIONS.LocalePolicyVariantLifecycleController_draft.path
    : API_OPERATIONS.LocalePolicyVariantLifecycleController_publish.path.replace('{id}', encodeURIComponent(action.publish.id));
  const fields = 'draft' in action ? action.draft : { decision_ref: action.decision };
  await backendApi.post(path.replace('/api/v1', ''), { ...fields, intent_id: action.intent }, {
    headers: { 'Idempotency-Key': action.intent }, ownOutcomeNotice: true,
  });
}

const reasons: Record<string, string> = {
  'LOCALE.CONTROL.SAME_OPERATOR': 'You drafted this version. A different operator must publish it.',
  'LOCALE.LIFECYCLE.ALREADY_PUBLISHED': 'This draft is already published.',
  'LOCALE.LIFECYCLE.STALE_BASE': 'Start a new draft from the latest publication.',
  'LOCALE.LIFECYCLE.EFFECTIVE_NOT_AFTER': 'The replacement must take effect after the previous version.',
  'LOCALE.LIFECYCLE.VERSION_EXISTS': 'That version is already published. Choose a different version.',
  'MFA_REQUIRED': 'Confirm your identity with a second factor and try again.',
};

/** Shown where the server refuses because the function is not released. */
export const NOT_AVAILABLE_YET = 'This function is not available yet.';

export function variantError(error: unknown, fallback: string) {
  if (isAxiosError<{ code?: string; error?: { code?: string } }>(error)) {
    const body = error.response?.data;
    const code = body?.error?.code ?? body?.code;
    if (code && Object.prototype.hasOwnProperty.call(reasons, code)) return reasons[code];
  }
  switch (localePolicyErrorKind(error)) {
    case 'disabled': return "This is not available in your school's release.";
    case 'denied': return 'You do not have permission for this action.';
    default: return fallback;
  }
}
