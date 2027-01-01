/** Feature 24 SV-8: the owner's school type list and pick (NestJS only). */
import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '@/lib/backend-api';

export interface SchoolTypeChoice {
  code: string;
  name: string;
}

export interface SchoolTypeRow {
  organization_id: string;
  name: string;
  institution_type: string | null;
  /** Saved and waiting for another person to publish it. */
  draft_institution_type?: string | null;
}

export interface SchoolTypePage {
  institution_types: SchoolTypeChoice[];
  data: SchoolTypeRow[];
  meta: { nextCursor: string | null; complete: boolean };
}

const path = (template: string) => template.replace('/api/v1', '');
const unwrap = <T>(body: T | { success: true; data: T }): T =>
  typeof body === 'object' && body !== null && 'success' in body ? body.data : (body as T);

export async function listSchoolTypes(after?: string): Promise<SchoolTypePage> {
  const { data } = await backendApi.get(path(API_OPERATIONS.SchoolInstitutionTypeController_list.path), {
    params: { limit: 100, after },
  });
  const page = unwrap<SchoolTypePage>(data);
  if (!Array.isArray(page.data) || !page.meta) throw new Error('Incomplete page');
  const choices = page.institution_types;
  if (!Array.isArray(choices) || !choices.length || choices.some(({ code, name }) =>
    typeof code !== 'string' || !code.trim() || typeof name !== 'string' || !name.trim()
  )) throw new Error('Incomplete taxonomy');
  return page;
}

export async function pickSchoolType(input: {
  organizationId: string;
  institutionType: string;
  reason: string;
  intentId: string;
}): Promise<void> {
  const route = path(API_OPERATIONS.SchoolInstitutionTypeController_pick.path).replace(
    '{id}',
    encodeURIComponent(input.organizationId),
  );
  await backendApi.post(
    route,
    { intent_id: input.intentId, institution_type: input.institutionType, reason: input.reason },
    { headers: { 'Idempotency-Key': input.intentId } },
  );
}
