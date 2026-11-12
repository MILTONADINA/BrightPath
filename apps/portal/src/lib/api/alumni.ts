// Alumni Management API — tracking, events, employment, donations. JWT-auth;
// tenant context is derived from the token server-side.

import { backendApi } from './backendApi';
import { mapAlumniRows, mapAlumnusRow, type Alumni } from './alumni-mapper';
import { toExactMoneyString } from '@/lib/exact-money';
import { fetchCompleteAlumniCollection } from './alumni-pagination';
import {
  createAlumniEventDraft,
  fetchAlumniEventPage,
  newAlumniEventIntentId,
  type AlumniEventDraftInput,
} from './alumni-event-setup';

// ---- Types ----

// The Alumni row shape lives in ./alumni-mapper alongside the derivation rules
// that produce it (this file is at its 300-line cap). Re-exported so existing
// `import type { Alumni } from '@/lib/api/alumni'` consumers keep working.
export type { Alumni } from './alumni-mapper';

export interface AlumniEmployment {
  id: string;
  alumni_id: string;
  company_name: string;
  job_title: string;
  industry?: string | null;
  start_date: string;
  end_date?: string | null;
  is_current: boolean;
  description?: string | null;
  created_at: string;
}

export interface AlumniDonation {
  id: string;
  tenant_id: string;
  alumni_id: string;
  /**
   * INV-MONEY-002: alumni_contributions.amount is `@db.Decimal(12,2)`, so it
   * is a STRING on the wire in both directions — Prisma serialises it as one,
   * and CreateContributionDto.amount is `@IsExactMoney` and rejects a JSON
   * number outright. Keep the donor's typed text; never round-trip a float.
   */
  amount: string;
  currency: string;
  donation_type: 'monetary' | 'in_kind' | 'scholarship' | 'infrastructure';
  purpose?: string | null;
  payment_method?: string | null;
  payment_reference?: string | null;
  donation_date: string;
  is_anonymous: boolean;
  receipt_number?: string | null;
  thank_you_sent: boolean;
  created_at: string;
}

/** Feature 46 projection of a versioned alumni event; `event_date` is the school-local date. */
export interface AlumniEvent {
  id: string;
  title: string;
  description?: string | null;
  event_date: string;
  location?: string | null; // always null: places are validated references (FR-002)
  is_published: boolean;
  state?: string | null;
  current_version?: number | null;
  published_version?: number | null;
  organization_id?: string | null;
  tenant_id?: string; created_by?: string; created_at?: string; updated_at?: string;
}

// Matches the backend CreateAlumniDto exactly (whitelist + forbidNonWhitelisted):
// the only accepted fields are the required student_id/graduation_year plus the
// optional current_email/current_phone/is_contactable. tenant_id is derived by
// the controller from the JWT and must NOT be sent in the body.
export interface CreateAlumniInput {
  student_id: string;
  graduation_year: number;
  current_email?: string;
  current_phone?: string;
  is_contactable?: boolean;
}

export type UpdateAlumniInput = Partial<CreateAlumniInput>;

// ============================================
// Alumni CRUD
// ============================================

export async function createAlumni(input: CreateAlumniInput): Promise<Alumni> {
  const { data } = await backendApi.post<Alumni>('/alumni', input);
  return data;
}

export async function updateAlumni(id: string, input: UpdateAlumniInput): Promise<Alumni> {
  const { data } = await backendApi.patch<Alumni>(`/alumni/${id}`, input);
  return data;
}

// Record-management list only. Feature 45 FR-001/FR-002: GET /alumni no
// longer serves directory search (any `search` answers 404
// RELEASE.OPERATION.DISABLED); directory use is lib/api/alumni-directory.ts.
export async function fetchAlumni(
  params: {
    graduationYear?: number;
    limit?: number;
    offset?: number;
  } = {}
): Promise<Alumni[]> {
  const data = await fetchCompleteAlumniCollection<Record<string, unknown>>('/alumni', {
    graduationYear: params.graduationYear,
  });
  // GET /alumni returns raw Prisma rows with no projection, so occupation /
  // company / location / degree arrive only as their real column names or on
  // the joined alumni_employment rows. Map them here — the same boundary
  // mapping fetchAlumniDonations below already does.
  return mapAlumniRows(data);
}

export async function fetchAlumniById(id: string): Promise<Alumni> {
  const { data } = await backendApi.get<Record<string, unknown>>(`/alumni/${id}`);
  return mapAlumnusRow(data ?? {});
}

// ============================================
// Employment
// ============================================

export async function addAlumniEmployment(
  input: Omit<AlumniEmployment, 'id' | 'created_at'>
): Promise<AlumniEmployment> {
  // No POST /alumni/employment exists; the registered route is
  // POST /alumni/:alumniId/employment. alumni comes from the path; tenant_id
  // from the JWT. Body must match CreateEmploymentDto exactly (whitelist +
  // forbidNonWhitelisted) so alumni_id/description are dropped.
  const { alumni_id: alumniId } = input;
  if (!alumniId) {
    throw new Error('addAlumniEmployment requires an alumni_id');
  }
  const { data } = await backendApi.post<AlumniEmployment>(`/alumni/${alumniId}/employment`, {
    company_name: input.company_name,
    job_title: input.job_title,
    industry: input.industry ?? undefined,
    start_date: input.start_date,
    end_date: input.end_date ?? undefined,
    is_current: input.is_current,
  });
  return data;
}

export async function updateAlumniEmployment(
  id: string,
  input: Partial<Omit<AlumniEmployment, 'id' | 'created_at'>>
): Promise<AlumniEmployment> {
  const { data } = await backendApi.patch<AlumniEmployment>(`/alumni/employment/${id}`, input);
  return data;
}

// ============================================
// Donations
// ============================================

export async function recordAlumniDonation(
  input: Omit<
    AlumniDonation,
    'id' | 'tenant_id' | 'created_at' | 'thank_you_sent'
  >
): Promise<AlumniDonation> {
  // The backend has no POST /alumni/donations; the registered create route is
  // POST /alumni/:alumniId/contributions (alumni-contributions.controller.ts).
  // The alumnus the donation belongs to comes from the path; tenant_id is
  // derived from the JWT. The body must match CreateContributionDto exactly
  // (whitelist + forbidNonWhitelisted): contribution_type, description,
  // amount, contribution_date, currency, purpose, payment_method.
  const { alumni_id: alumniId } = input;
  if (!alumniId) {
    throw new Error('recordAlumniDonation requires an alumni_id');
  }
  const body = {
    contribution_type: input.donation_type,
    description: input.purpose?.trim() ? input.purpose : `${input.donation_type} donation`,
    // The exactness gate for this route: an amount that cannot be sent
    // exactly throws here instead of arriving as a rounded ledger entry.
    amount: toExactMoneyString(input.amount, 'amount'),
    contribution_date: input.donation_date,
    currency: input.currency,
    purpose: input.purpose ?? undefined,
    payment_method: input.payment_method ?? undefined,
  };
  const { data } = await backendApi.post<AlumniDonation>(`/alumni/${alumniId}/contributions`, body);
  return data;
}

// Feature 48 FR-014: POST /alumni/donations/:id/thank-you is guarded off and
// replaced by the event-operations thank-you (separate author and dispatcher
// authority, consent re-check at dispatch). The portal no longer calls it.

export async function fetchAlumniDonations(
  params: {
    alumniId?: string;
    year?: number;
    isAnonymous?: boolean;
  } = {}
) {
  const data = await fetchCompleteAlumniCollection<Record<string, unknown>>(
    '/alumni/collection-pages/donations',
    { alumniId: params.alumniId, year: params.year }
  );
  // Map alumni_contributions columns (contribution_type/date, anonymous,
  // acknowledgment_sent, nested alumni.students identity) to the shape the
  // Donations table reads (type/date, masked donor_name, thank_you_sent).
  return (Array.isArray(data) ? data : []).map((d) => {
    const anon = d.anonymous ?? d.is_anonymous ?? false;
    const s = (d.alumni as { students?: { first_name?: string; last_name?: string } } | null)
      ?.students;
    const donor_name = anon
      ? 'Anonymous'
      : [s?.first_name, s?.last_name].filter(Boolean).join(' ') || 'Unknown';
    return {
      ...d,
      donation_type: d.contribution_type ?? d.donation_type,
      donation_date: d.contribution_date ?? d.donation_date,
      is_anonymous: anon,
      donor_name: d.donor_name ?? donor_name,
      thank_you_sent: d.acknowledgment_sent ?? d.thank_you_sent ?? false,
    };
  });
}

// GET /alumni/donations/stats lives in ./alumni-donation-stats (300-line cap);
// re-exported so existing `from '@/lib/api/alumni'` imports keep working.
export { getAlumniDonationStats, type AlumniDonationStats } from './alumni-donation-stats';

// ============================================
// Events
// ============================================

type EventFacts = Pick<AlumniEvent, 'state' | 'current_version' | 'published_version' | 'organization_id'>;
const eventRow = (id: string, title: string, date: string | null | undefined, facts: EventFacts, description: string | null = null): AlumniEvent =>
  ({ id, title, description, event_date: date ?? '', location: null, is_published: facts.state === 'PUBLISHED', ...facts });

// Feature 46: POST /alumni/events takes the versioned draft contract (school-local start/end,
// location_ref_id, policy/fee references); no free-text location or date-only event_date.
export async function createAlumniEvent(
  input: AlumniEventDraftInput & { intent_id?: string },
  _createdBy?: string
): Promise<AlumniEvent> {
  const { intent_id: intentId, ...draft } = input;
  const view = await createAlumniEventDraft(draft, intentId ?? newAlumniEventIntentId());
  const { state, current_version, published_version, organization_id } = view;
  return eventRow(view.event_id, view.version?.title ?? draft.title, view.version?.local_start?.slice(0, 10),
    { state, current_version, published_version, organization_id }, view.version?.description ?? null);
}

// GET /alumni/events: ONE keyset page (limit <= 100, default 25). "Upcoming" is honoured only via
// `fromDate`, a school-local date the caller computes in the tenant zone (never inferred here).
export async function fetchAlumniEvents(
  params: { upcoming?: boolean; isPublished?: boolean; fromDate?: string; toDate?: string; limit?: number; cursor?: string } = {}
): Promise<AlumniEvent[]> {
  const page = await fetchAlumniEventPage({
    limit: params.limit, cursor: params.cursor, from_local_date: params.fromDate, to_local_date: params.toDate,
  });
  const rows = page.items.map((e) => eventRow(e.id, e.event_name, e.event_date, {
    state: e.model_state, current_version: e.current_version,
    published_version: e.published_version, organization_id: e.organization_id,
  }));
  return params.isPublished ? rows.filter((r) => r.is_published) : rows;
}

// ============================================
// Statistics
// ============================================

/**
 * Administrative record counts ("Records", not outcomes). Attributes that
 * are not modelled are listed in `notMeasured` instead of being sent as 0
 * (feature 49 FR-002), so the UI shows "Not measured", never a zero.
 */
export interface AlumniRecordStatistics {
  label: 'RECORDS';
  total: number;
  recentGraduates: number;
  /** null: not collected without an approved inventory (feature 45 FR-007). */
  mentors?: number | null;
  publicProfiles?: number | null;
  notCollected?: string[];
  byDecade: Record<string, number>;
  notMeasured: string[];
}

export async function getAlumniStatistics(): Promise<AlumniRecordStatistics> {
  const { data } = await backendApi.get<AlumniRecordStatistics>('/alumni/statistics');
  return data;
}
