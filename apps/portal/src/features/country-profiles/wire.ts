/**
 * Feature 11 wire adapter: maps the backend's country-profile DTOs (the
 * authoritative contract in backend/src/settings/dto/country-profiles.dto.ts)
 * onto the portal view types in ./types. No field is invented: values the
 * backend does not send (profile name, supported scope, saved timezone and
 * currency) stay null and the UI falls back to the country code / "not set".
 */
import type {
  CountryProfilePage,
  CountryProfileSummary,
  CountryProfileVersion,
  LabelSetDefinition,
  TenantCountryProfileSelection,
  TextDirection,
} from './types';

type Obj = Record<string, unknown>;

export interface WireSummary {
  country_code: string;
  version: number;
  status: string;
  locales?: string[];
  currencies?: string[];
  evidenced_at?: string | null;
}

export interface WireVersion extends WireSummary {
  scripts?: string[];
  direction?: string | null;
  timezone_policy?: Obj | null;
  calendar_policy?: Obj | null;
  rules?: Obj | null;
}

export interface WirePage {
  items: WireSummary[];
  next_cursor: string | null;
}

export interface WireSelection {
  id: string;
  country_code: string;
  version: number;
  effective_from: string;
  selected_by: string;
}

export interface WireSelectionResponse {
  selection: WireSelection | null;
  profile: WireSummary | null;
}

export interface WireReason {
  code: string;
  rule_id?: string;
  message?: string;
}

function asObj(value: unknown): Obj | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Obj) : null;
}

function str(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

function num(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function direction(value: unknown): TextDirection | null {
  const v = typeof value === 'string' ? value.toLowerCase() : '';
  return v === 'ltr' || v === 'rtl' ? v : null;
}

/** Policies are objects on the wire; the portal shows their `description` only. */
function policyText(value: unknown): string | null {
  return str(asObj(value)?.description);
}

export function fromWireSummary(w: WireSummary): CountryProfileSummary {
  return { country_code: w.country_code, version: String(w.version), name: w.country_code, status: w.status };
}

export function fromWireVersion(w: WireVersion): CountryProfileVersion {
  const rules = asObj(w.rules) ?? {};
  const phone = asObj(rules.phone);
  const address = asObj(rules.address);
  const name = asObj(rules.name);
  const offered = Array.isArray(rules.label_sets)
    ? rules.label_sets
    : (asObj(rules.label_sets)?.offered as unknown[] | undefined) ?? [];
  const labelSets: LabelSetDefinition[] = offered
    .filter((k): k is string => typeof k === 'string')
    .map((k) => ({ label_set: k, values: [], purpose_ref: null }));
  return {
    ...fromWireSummary(w),
    locales: w.locales ?? null,
    scripts: w.scripts ?? null,
    direction: direction(w.direction),
    timezone_policy: policyText(w.timezone_policy),
    calendar_policy: policyText(w.calendar_policy),
    currencies: w.currencies ?? null,
    phone_rules: phone ? { example: str(phone.example) } : null,
    address_rules: address ? { max_lines: num(address.max_lines) } : null,
    name_rules: name ? { max_length: num(name.max_length) } : null,
    label_sets: labelSets,
    supported_scope: null,
  };
}

export function fromWirePage(w: WirePage, limit: number): CountryProfilePage {
  const items = Array.isArray(w?.items) ? w.items : [];
  const nextCursor = w?.next_cursor ?? null;
  return {
    data: items.map(fromWireSummary),
    meta: { total: items.length, limit, hasMore: nextCursor !== null, nextCursor },
  };
}

export function fromWireSelection(
  w: WireSelectionResponse,
  profile: CountryProfileVersion | null,
): TenantCountryProfileSelection {
  const sel = w?.selection ?? null;
  return {
    profile,
    selection_version: sel?.id ?? null,
    effective_at: sel?.effective_from ?? null,
    selected_by: sel?.selected_by ?? null,
    timezone: null,
    currency: null,
  };
}

/** Reasons are objects on the wire; the portal keeps only the stable code. */
export function reasonCodes(reasons: unknown): string[] {
  if (!Array.isArray(reasons)) return [];
  return reasons
    .map((r) => (typeof r === 'string' ? r : str((r as WireReason | null)?.code)))
    .filter((c): c is string => c !== null);
}
