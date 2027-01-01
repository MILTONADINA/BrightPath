/**
 * Country profile and locale API module (feature 11, US-11.2).
 *
 * Every call goes through the NestJS backend via backendApi; the portal never
 * reads Supabase directly. Mutations send the `Idempotency-Key` header and a
 * body `intent_id` carrying the same value; a retry resends the same intent so
 * a lost response cannot duplicate the effect.
 */
import { backendApi } from '@/lib/backend-api';
import type {
  ContactKind,
  CountryProfilePage,
  CountryProfileVersion,
  LabelSetDefinition,
  MutationIntent,
  TenantCountryProfileSelection,
  ValidateContactResult,
  ValidateNameResult,
} from './types';
import {
  fromWirePage,
  fromWireSelection,
  fromWireVersion,
  reasonCodes,
  type WirePage,
  type WireSelectionResponse,
  type WireVersion,
} from './wire';

/** Settings lists paginate at 25 (Screen Requirements, Performance). */
export const COUNTRY_PROFILE_PAGE_SIZE = 25;

export function newIntent(): MutationIntent {
  return { intentId: crypto.randomUUID() };
}

function idempotencyHeaders(intent: MutationIntent) {
  return { headers: { 'Idempotency-Key': intent.intentId } };
}

/** Reads the selection, then the full selected version (rules live on the version). */
export async function fetchTenantCountryProfile(): Promise<TenantCountryProfileSelection> {
  const { data } = await backendApi.get<WireSelectionResponse & { profile?: CountryProfileVersion | null; selection_version?: string | null; timezone?: string | null; currency?: string | null; effective_at?: string | null; selected_by?: string | null }>('/settings/country-profile');
  const embedded = data?.profile;
  if (embedded && (embedded.phone_rules || embedded.name_rules || embedded.label_sets || embedded.supported_scope)) {
    return {
      profile: embedded,
      selection_version: data.selection_version ?? data.selection?.id ?? null,
      effective_at: data.effective_at ?? data.selection?.effective_from ?? null,
      selected_by: data.selected_by ?? data.selection?.selected_by ?? null,
      timezone: data.timezone ?? null,
      currency: data.currency ?? null,
    };
  }
  const sel = data?.selection ?? null;
  const profile = sel ? await fetchCountryProfileVersion(sel.country_code, String(sel.version)) : null;
  return fromWireSelection(data, profile);
}

export async function fetchCountryProfileCatalogue(cursor?: string | null): Promise<CountryProfilePage> {
  const params: Record<string, string | number> = { limit: COUNTRY_PROFILE_PAGE_SIZE };
  if (cursor) params.after = cursor;
  const { data } = await backendApi.get<WirePage>('/settings/country-profiles', { params });
  return fromWirePage(data, COUNTRY_PROFILE_PAGE_SIZE);
}

export async function fetchCountryProfileVersion(code: string, version: string): Promise<CountryProfileVersion> {
  const { data } = await backendApi.get<WireVersion>(
    `/settings/country-profiles/${encodeURIComponent(code)}/versions/${encodeURIComponent(version)}`,
  );
  return fromWireVersion(data);
}

export interface SelectCountryProfileInput {
  country_code: string;
  version: string;
  base_version?: string | null;
}

export async function selectCountryProfile(
  input: SelectCountryProfileInput,
  intent: MutationIntent,
): Promise<TenantCountryProfileSelection> {
  const body: Record<string, unknown> = {
    country_code: input.country_code,
    // The wire contract is an integer; the screens keep it as text.
    version: /^\d+$/.test(input.version) ? Number(input.version) : input.version,
    intent_id: intent.intentId,
  };
  if (input.base_version) body.base_version = input.base_version;
  await backendApi.put('/settings/country-profile', body, idempotencyHeaders(intent));
  return fetchTenantCountryProfile();
}

export interface ValidateContactInput {
  kind: ContactKind;
  value: string;
  country_hint?: string | null;
}

/** Read-only check; the server's answer is authoritative. */
export async function validateContact(input: ValidateContactInput): Promise<ValidateContactResult> {
  const body: Record<string, unknown> = { kind: input.kind, value: input.value };
  if (input.country_hint) body.country_hint = input.country_hint;
  const { data } = await backendApi.post<ValidateContactResult>('/settings/locale/validate-contact', body);
  return { ...data, reasons: reasonCodes(data?.reasons) };
}

/** Read-only check; the value is sent exactly as typed (no folding or trimming). */
export async function validateName(value: string): Promise<ValidateNameResult> {
  const { data } = await backendApi.post<ValidateNameResult>('/settings/locale/validate-name', { value });
  return { ...data, reasons: reasonCodes(data?.reasons) };
}

export interface UpdateLabelSetInput {
  label_set: string;
  values: string[];
  purpose_ref: string;
}

export async function updateLabelSet(
  input: UpdateLabelSetInput,
  intent: MutationIntent,
): Promise<LabelSetDefinition> {
  const { data } = await backendApi.put<LabelSetDefinition>(
    '/settings/locale/labels',
    { ...input, intent_id: intent.intentId },
    idempotencyHeaders(intent),
  );
  return data;
}

export interface UpdateTenantLocalizationInput {
  timezone?: string;
  currency?: string;
}

/**
 * Existing endpoint PATCH /settings/tenants (caller tenant from the JWT).
 * Only validated IANA timezone and canonical currency are sent; never
 * free-form `settings` and never a country-specific pattern.
 */
export async function updateTenantLocalization(
  input: UpdateTenantLocalizationInput,
  intent: MutationIntent,
): Promise<void> {
  await backendApi.patch('/settings/tenants', input, idempotencyHeaders(intent));
}
