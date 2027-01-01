/** Feature 11 platform publication. Calls the NestJS backend only. */
import { backendApi } from '@/lib/api/backendApi';
import { intentFor } from '@/pages/organization/institutions/intents';

export interface ProfileSummary {
  country_code: string;
  version: number;
  status: 'PROPOSAL' | 'EVIDENCED' | 'RETIRED';
}

/** Everything a publication restates, exactly as stored. */
export interface ProfileContent {
  version: number;
  institution_types: string[];
  locales: string[];
  scripts: string[];
  direction: string;
  timezone_policy: Record<string, unknown>;
  calendar_policy: Record<string, unknown>;
  rules: Record<string, unknown>;
  currencies: string[];
  device_envelope_ref: string | null;
  evidence_refs: Record<string, string[]>;
}

export interface ProfileVersion extends ProfileContent {
  country_code: string;
  status: ProfileSummary['status'];
  publication_blockers?: { claim: string; problem: 'NO_EVIDENCE' | 'NOT_VERIFIED' }[];
}

export interface ProfilePage {
  items: ProfileSummary[];
  next_cursor: string | null;
}

export async function listProfiles(after?: string): Promise<ProfilePage> {
  const { data } = await backendApi.get('/settings/country-profiles', {
    params: { limit: 25, after },
  });
  return data;
}

export async function readProfile(row: ProfileSummary): Promise<ProfileVersion> {
  const { data } = await backendApi.get(
    `/settings/country-profiles/${row.country_code}/versions/${row.version}`,
  );
  return data;
}

export const contentOf = (p: ProfileVersion): ProfileContent => ({
  version: p.version,
  institution_types: p.institution_types,
  locales: p.locales,
  scripts: p.scripts,
  direction: p.direction,
  timezone_policy: p.timezone_policy,
  calendar_policy: p.calendar_policy,
  rules: p.rules,
  currencies: p.currencies,
  device_envelope_ref: p.device_envelope_ref,
  evidence_refs: p.evidence_refs,
});

/** One intent per country, status and content, kept until it succeeds. */
export async function publishProfile(
  code: string,
  status: ProfileSummary['status'],
  content: ProfileContent,
): Promise<void> {
  const body = { ...content, status };
  const { intent, settle } = intentFor('country.publish', code, body);
  await backendApi.put(
    `/platform/country-profiles/${code}`,
    { ...body, intent_id: intent.intent_id },
    { headers: { 'Idempotency-Key': intent.key } },
  );
  settle();
}
