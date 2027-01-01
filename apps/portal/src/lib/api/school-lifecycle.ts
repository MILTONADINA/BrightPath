import { withStepUp } from '../web-session/step-up-broker';
import { backendApi } from './backendApi';

export async function schoolAct<T>(path: string, body: object, intent = crypto.randomUUID().toString()): Promise<T> {
  const request = { ...body, intent_id: intent };
  const options = { headers: { 'Idempotency-Key': intent } };
  const response = await withStepUp('TENANT_LIFECYCLE', () => backendApi.post<T>(path, request, options));
  return response.data;
}

// A legacy form has no version snapshot. Never silently retry a version
// conflict against a newer name: review it in School records instead.
export async function renameFromProfile(id: string, name: string) {
  const { data } = await backendApi.get<{ name: string }>(`/organization/schools/${id}/basic`);
  if (data.name !== name.trim()) {
    await schoolAct(`/organization/schools/${id}/name-versions`, { display_name: name.trim(), base_version: 0 });
  }
}

export async function patchSchoolProfile(id: string, fields: object) {
  const { name, ...rest } = fields as Record<string, unknown>;
  if (typeof name === 'string') await renameFromProfile(id, name);
  if (Object.keys(rest).length) await backendApi.patch(`/organization/schools/${id}`, rest);
}
