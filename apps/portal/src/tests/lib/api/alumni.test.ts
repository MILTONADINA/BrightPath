/**
 * Tests for lib/api/alumni.ts
 *
 * Note: alumni.ts imports from '@/lib/api/backendApi'
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
  },
}));

import {
  createAlumni,
  updateAlumni,
  fetchAlumni,
  fetchAlumniById,
  addAlumniEmployment,
  updateAlumniEmployment,
  fetchAlumniDonations,
  getAlumniDonationStats,
  createAlumniEvent,
  fetchAlumniEvents,
  getAlumniStatistics,
} from '@/lib/api/alumni';
import * as alumniApi from '@/lib/api/alumni';

describe('api/alumni', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: { id: 'new' } });
    mockPatch.mockResolvedValue({ data: { id: 'updated' } });
  });

  // ---- Alumni CRUD ----

  it('createAlumni calls POST /alumni', async () => {
    mockPost.mockResolvedValue({ data: { id: 'al1', student_id: 's1', graduation_year: 2024 } });
    const result = await createAlumni({ student_id: 's1', graduation_year: 2024 });
    expect(mockPost).toHaveBeenCalledWith('/alumni', expect.objectContaining({ student_id: 's1' }));
    expect(result.graduation_year).toBe(2024);
  });

  it('updateAlumni calls PATCH /alumni/:id', async () => {
    // is_contactable is a real alumni column AND an UpdateAlumniDto field.
    // (current_occupation is neither — the DTO runs whitelist +
    // forbidNonWhitelisted, so sending it would 400.)
    mockPatch.mockResolvedValue({ data: { id: 'al1', is_contactable: false } });
    const result = await updateAlumni('al1', { is_contactable: false });
    expect(mockPatch).toHaveBeenCalledWith('/alumni/al1', { is_contactable: false });
    expect(result.is_contactable).toBe(false);
  });

  it('fetchAlumni calls GET /alumni with params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'al1' }] });
    const result = await fetchAlumni({ graduationYear: 2020, limit: 10 });
    expect(mockGet).toHaveBeenCalledWith('/alumni', {
      params: { graduationYear: 2020, search: undefined, limit: 100 },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchAlumni maps the real columns onto what the alumni screens read', async () => {
    // Regression: GET /alumni returns raw Prisma rows, so occupation/company/
    // location/degree were undefined on every card and the admin table printed
    // "-" in Occupation / Employer / Location for every alumnus.
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'al1',
          degree_obtained: 'BEd',
          current_city: 'Kampala',
          current_country: 'UG',
          full_name: null,
          students: { first_name: 'Ada', last_name: 'Ola' },
          alumni_employment: [{ company_name: 'MTN', job_title: 'Analyst', is_current: true }],
        },
      ],
    });
    const [row] = await fetchAlumni();
    expect(row.current_occupation).toBe('Analyst');
    expect(row.current_company).toBe('MTN');
    expect(row.current_location).toBe('Kampala, UG');
    expect(row.degree_earned).toBe('BEd');
    expect(row.full_name).toBe('Ada Ola');
  });

  it('fetchAlumni works with no params', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchAlumni();
    expect(mockGet).toHaveBeenCalledWith('/alumni', {
      params: { graduationYear: undefined, search: undefined, limit: 100 },
    });
  });

  it('fetchAlumni follows the authoritative cursor and keeps page-two alumni', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: [{ id: 'al1' }],
        meta: { hasMore: true, nextCursor: 'alumni-page-2' },
      })
      .mockResolvedValueOnce({
        data: [{ id: 'al101' }],
        meta: { hasMore: false, nextCursor: null },
      });

    const result = await fetchAlumni({ graduationYear: 2020 });

    expect(result.map((row) => row.id)).toEqual(['al1', 'al101']);
    // FR-002 (feature 45): the record list never sends a directory `search`.
    expect(mockGet.mock.calls[1][1].params).not.toHaveProperty('search');
    expect(mockGet).toHaveBeenNthCalledWith(2, '/alumni', {
      params: {
        graduationYear: 2020,
        limit: 100,
        after: 'alumni-page-2',
      },
    });
  });

  it('fetchAlumniById calls GET /alumni/:id and maps the row', async () => {
    mockGet.mockResolvedValue({
      data: {
        id: 'al1',
        graduation_year: 2022,
        alumni_employment: [{ company_name: 'Equity Bank', job_title: 'Teller', is_current: true }],
      },
    });
    const result = await fetchAlumniById('al1');
    expect(mockGet).toHaveBeenCalledWith('/alumni/al1');
    expect(result.graduation_year).toBe(2022);
    expect(result.current_company).toBe('Equity Bank');
  });

  // ---- Employment ----

  it('addAlumniEmployment calls POST /alumni/:alumniId/employment (not /alumni/employment)', async () => {
    mockPost.mockResolvedValue({ data: { id: 'emp1', company_name: 'Safaricom' } });
    const result = await addAlumniEmployment({
      alumni_id: 'al1',
      company_name: 'Safaricom',
      job_title: 'Engineer',
      industry: 'Telecommunications',
      start_date: '2024-01-01',
      is_current: true,
      description: 'should be dropped',
    });
    // Repointed to the registered path-param create route.
    expect(mockPost).toHaveBeenCalledWith(
      '/alumni/al1/employment',
      expect.objectContaining({ company_name: 'Safaricom' })
    );
    // Must NOT hit the non-existent dead-write route.
    expect(mockPost).not.toHaveBeenCalledWith('/alumni/employment', expect.anything());
    // Body must match CreateEmploymentDto whitelist only — no alumni_id/description
    // (would 400 under forbidNonWhitelisted).
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).not.toHaveProperty('alumni_id');
    expect(body).not.toHaveProperty('description');
    expect(body).toMatchObject({
      company_name: 'Safaricom',
      job_title: 'Engineer',
      industry: 'Telecommunications',
      start_date: '2024-01-01',
      is_current: true,
    });
    expect(result.company_name).toBe('Safaricom');
  });

  it('addAlumniEmployment throws when alumni_id is missing (no path target)', async () => {
    await expect(
      addAlumniEmployment({
        alumni_id: '',
        company_name: 'Safaricom',
        job_title: 'Engineer',
        start_date: '2024-01-01',
        is_current: true,
      })
    ).rejects.toThrow(/alumni_id/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('updateAlumniEmployment calls PATCH /alumni/employment/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'emp1', is_current: false } });
    const result = await updateAlumniEmployment('emp1', { is_current: false });
    expect(mockPatch).toHaveBeenCalledWith('/alumni/employment/emp1', { is_current: false });
    expect(result.is_current).toBe(false);
  });

  // ---- Donations ----

  // Feature 44 FR-005: recordAlumniDonation (typed amount -> POST
  // /alumni/:alumniId/contributions) is removed because the backend refuses
  // it. Money enters only through a finance settlement link, so no typed
  // donation amount can be written from this client.
  it('recordAlumniDonation is no longer exported and no contribution write is possible', () => {
    expect(alumniApi).not.toHaveProperty('recordAlumniDonation');
    expect(alumniApi).not.toHaveProperty('markThankYouSent');
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('fetchAlumniDonations pages the canonical collection and maps contribution columns', async () => {
    // R54-01: backend columns are contribution_type/contribution_date/anonymous.
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'don1',
          contribution_type: 'monetary',
          contribution_date: '2026-01-01',
          anonymous: true,
        },
      ],
    });
    const result = await fetchAlumniDonations({ alumniId: 'al1' });
    expect(mockGet).toHaveBeenCalledWith('/alumni/collection-pages/donations', {
      params: { alumniId: 'al1', year: undefined, limit: 100 },
    });
    expect(result[0].donation_type).toBe('monetary');
    expect(result[0].donation_date).toBe('2026-01-01');
    expect(result[0].is_anonymous).toBe(true);
  });

  it('getAlumniDonationStats calls GET /alumni/donations/stats', async () => {
    mockGet.mockResolvedValue({
      data: {
        source: 'finance_ledger',
        totalDonations: 10,
        totalAmount: '50000.00',
        currency: 'KES',
        mixedCurrency: false,
        amountsByCurrency: [{ currency: 'KES', amount: '50000.00', count: 10 }],
        unprovedCount: 2,
        unreconciledCount: 1,
        ledgerCorrectedCount: 0,
        legacyUnverifiedCount: 1,
        complete: true,
      },
    });
    const result = await getAlumniDonationStats(2026);
    expect(mockGet).toHaveBeenCalledWith('/alumni/donations/stats', { params: { year: 2026 } });
    // INV-MONEY-002: totals are exact decimal strings, per currency.
    expect(result.totalAmount).toBe('50000.00');
    expect(result.amountsByCurrency[0]).toEqual({ currency: 'KES', amount: '50000.00', count: 10 });
  });

  // ---- Events ----

  it('createAlumniEvent posts the versioned draft contract (no forbidden keys)', async () => {
    // Feature 46: POST /alumni/events takes the versioned draft contract
    // (school-local start/end, location_ref_id); tenant_id and the author are
    // server-derived, and the route uses forbidNonWhitelisted.
    mockPost.mockResolvedValue({
      data: {
        event_id: 'ev1',
        organization_id: 'org-1',
        state: 'DRAFT',
        current_version: 1,
        published_version: null,
        version: { title: 'Reunion 2026', local_start: '2026-12-01T18:00', description: 'Class of 2016' },
      },
    });
    const result = await createAlumniEvent({
      organization_id: 'org-1',
      title: 'Reunion 2026',
      event_type: 'reunion',
      local_start: '2026-12-01T18:00',
      location_ref_id: 'loc-1',
      description: 'Class of 2016',
      intent_id: 'intent-1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/alumni/events',
      {
        organization_id: 'org-1',
        title: 'Reunion 2026',
        event_type: 'reunion',
        description: 'Class of 2016',
        local_start: '2026-12-01T18:00',
        location_ref_id: 'loc-1',
        intent_id: 'intent-1',
      },
      { headers: { 'Idempotency-Key': 'intent-1' } },
    );
    // No forbidden keys leak into the request body.
    const sentBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(sentBody).not.toHaveProperty('tenant_id');
    expect(sentBody).not.toHaveProperty('is_published');
    expect(sentBody).not.toHaveProperty('created_by');
    expect(sentBody).not.toHaveProperty('location');
    expect(sentBody).not.toHaveProperty('event_date');
    expect(result.id).toBe('ev1');
    expect(result.title).toBe('Reunion 2026');
    expect(result.event_date).toBe('2026-12-01');
    expect(result.is_published).toBe(false);
  });

  it('fetchAlumniEvents pages the canonical collection and maps event_name -> title', async () => {
    // R54-02: backend column is event_name (no title/event_type column).
    mockGet.mockResolvedValue({ data: [{ id: 'ev1', event_name: 'Networking' }] });
    const result = await fetchAlumniEvents({ upcoming: true, isPublished: true, limit: 5 });
    expect(mockGet).toHaveBeenCalledWith('/alumni/collection-pages/events', {
      params: { upcoming: true, limit: 100 },
    });
    expect(result[0].title).toBe('Networking');
    expect(result[0]).not.toHaveProperty('event_type');
  });

  // ---- Statistics ----

  it('getAlumniStatistics calls GET /alumni/statistics', async () => {
    mockGet.mockResolvedValue({
      data: {
        label: 'RECORDS',
        total: 500,
        recentGraduates: 50,
        byDecade: { '2010s': 100 },
        notMeasured: ['mentors', 'publicProfiles'],
      },
    });
    const result = await getAlumniStatistics();
    expect(mockGet).toHaveBeenCalledWith('/alumni/statistics');
    expect(result.total).toBe(500);
    expect(result.notMeasured).toEqual(['mentors', 'publicProfiles']);
    expect(result).not.toHaveProperty('mentors');
  });
});
