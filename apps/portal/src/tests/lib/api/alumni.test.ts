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
  recordAlumniDonation,
  markThankYouSent,
  fetchAlumniDonations,
  getAlumniDonationStats,
  createAlumniEvent,
  fetchAlumniEvents,
  getAlumniStatistics,
} from '@/lib/api/alumni';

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

  it('recordAlumniDonation posts to POST /alumni/:alumniId/contributions (not /alumni/donations)', async () => {
    mockPost.mockResolvedValue({ data: { id: 'don1', amount: '5000.00' } });
    const result = await recordAlumniDonation({
      tenant_id: 't1',
      alumni_id: '3f2a6c1e-9b4d-4e8a-9c2f-1a2b3c4d5e6f',
      amount: '5000.00',
      currency: 'KES',
      donation_type: 'monetary',
      purpose: 'Library fund',
      payment_method: 'mpesa',
      donation_date: '2026-01-01',
      is_anonymous: false,
    } as never);
    // Repointed to the registered contributions create route.
    expect(mockPost).toHaveBeenCalledWith(
      '/alumni/3f2a6c1e-9b4d-4e8a-9c2f-1a2b3c4d5e6f/contributions',
      expect.any(Object)
    );
    // Must NOT hit the non-existent dead-write route.
    expect(mockPost).not.toHaveBeenCalledWith('/alumni/donations', expect.anything());
    expect(result.amount).toBe('5000.00');
  });

  it('recordAlumniDonation maps the body to the CreateContributionDto whitelist only', async () => {
    mockPost.mockResolvedValue({ data: { id: 'don1' } });
    await recordAlumniDonation({
      tenant_id: 't1',
      alumni_id: '7c9e6b0a-1d2f-4a3b-8c5d-6e7f8a9b0c1d',
      amount: '2500.00',
      currency: 'USD',
      donation_type: 'scholarship',
      purpose: 'STEM scholarship',
      payment_method: 'card',
      payment_reference: 'ref-123',
      donation_date: '2026-02-15',
      is_anonymous: true,
      receipt_number: 'RCPT-9',
    } as never);
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(body).toEqual({
      contribution_type: 'scholarship',
      description: 'STEM scholarship',
      amount: '2500.00',
      contribution_date: '2026-02-15',
      currency: 'USD',
      purpose: 'STEM scholarship',
      payment_method: 'card',
    });
    // Non-whitelisted keys (would 400 under forbidNonWhitelisted) are dropped.
    expect(body).not.toHaveProperty('donation_type');
    expect(body).not.toHaveProperty('donation_date');
    expect(body).not.toHaveProperty('is_anonymous');
    expect(body).not.toHaveProperty('payment_reference');
    expect(body).not.toHaveProperty('receipt_number');
    expect(body).not.toHaveProperty('tenant_id');
    expect(body).not.toHaveProperty('alumni_id');
  });

  // INV-MONEY-002: CreateContributionDto.amount is @IsExactMoney — it accepts
  // ONLY a string matching /^(0|[1-9]\d*)(\.\d{1,2})?$/. Sending the JSON
  // number the form used to produce (parseFloat) is a hard 400 in production.
  it('recordAlumniDonation sends amount as an exact decimal STRING, never a number', async () => {
    mockPost.mockResolvedValue({ data: { id: 'don1' } });
    await recordAlumniDonation({
      tenant_id: 't1',
      alumni_id: '9a8b7c6d-5e4f-4a3b-2c1d-0e9f8a7b6c5d',
      // The exact text an officer types into the amount field.
      amount: '1234.50',
      currency: 'KES',
      donation_type: 'monetary',
      purpose: 'Bursary',
      donation_date: '2026-03-01',
      is_anonymous: false,
    } as never);
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(typeof body.amount).toBe('string');
    expect(body.amount).toBe('1234.50');
    expect(body.amount).toMatch(/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/);
  });

  it('recordAlumniDonation refuses an amount that cannot be sent exactly', async () => {
    await expect(
      recordAlumniDonation({
        tenant_id: 't1',
        alumni_id: '9a8b7c6d-5e4f-4a3b-2c1d-0e9f8a7b6c5d',
        // A float sum the user never typed — 0.1 + 0.2 === 0.30000000000000004.
        amount: 0.1 + 0.2,
        currency: 'KES',
        donation_type: 'monetary',
        donation_date: '2026-03-01',
        is_anonymous: false,
      } as never)
    ).rejects.toThrow(/amount/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('recordAlumniDonation derives a non-empty description when purpose is blank', async () => {
    mockPost.mockResolvedValue({ data: { id: 'don1' } });
    await recordAlumniDonation({
      tenant_id: 't1',
      alumni_id: 'b1c2d3e4-f5a6-4b7c-8d9e-0a1b2c3d4e5f',
      amount: 100,
      currency: 'KES',
      donation_type: 'monetary',
      purpose: '   ',
      donation_date: '2026-03-01',
      is_anonymous: false,
    } as never);
    const body = mockPost.mock.calls[0][1] as Record<string, unknown>;
    // description is @IsNotEmpty in the DTO — must fall back, never empty.
    expect(body.description).toBe('monetary donation');
  });

  it('recordAlumniDonation throws when alumni_id is missing (no path target)', async () => {
    await expect(
      recordAlumniDonation({
        tenant_id: 't1',
        alumni_id: '',
        amount: 100,
        currency: 'KES',
        donation_type: 'monetary',
        donation_date: '2026-03-01',
        is_anonymous: false,
      } as never)
    ).rejects.toThrow(/alumni_id/);
    expect(mockPost).not.toHaveBeenCalled();
  });

  it('markThankYouSent calls POST /alumni/donations/:id/thank-you', async () => {
    mockPost.mockResolvedValue({});
    await markThankYouSent('don1');
    expect(mockPost).toHaveBeenCalledWith('/alumni/donations/don1/thank-you');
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
        totalDonations: 10,
        totalAmount: 50000,
        byType: { monetary: 8, inKind: 2, scholarship: 0, infrastructure: 0 },
      },
    });
    const result = await getAlumniDonationStats(2026);
    expect(mockGet).toHaveBeenCalledWith('/alumni/donations/stats', { params: { year: 2026 } });
    expect(result.totalAmount).toBe(50000);
    expect(result.byType.monetary).toBe(8);
  });

  // ---- Events ----

  it('createAlumniEvent maps input to CreateEventDto (event_name, no forbidden keys)', async () => {
    // R54-02: backend column/DTO field is event_name (not title); the route
    // uses whitelist + forbidNonWhitelisted, so title/tenant_id and other
    // server-derived keys must be stripped or it 400s. tenant_id is
    // server-derived from the JWT.
    mockPost.mockResolvedValue({ data: { id: 'ev1', title: 'Reunion 2026' } });
    const result = await createAlumniEvent({
      title: 'Reunion 2026',
      event_date: '2026-12-01',
      location: 'Main Hall',
      description: 'Class of 2016',
    });
    expect(mockPost).toHaveBeenCalledWith('/alumni/events', {
      event_name: 'Reunion 2026',
      event_date: '2026-12-01',
      description: 'Class of 2016',
      location: 'Main Hall',
    });
    // No forbidden keys leak into the request body.
    const sentBody = mockPost.mock.calls[0][1] as Record<string, unknown>;
    expect(sentBody).not.toHaveProperty('title');
    expect(sentBody).not.toHaveProperty('tenant_id');
    expect(sentBody).not.toHaveProperty('is_published');
    expect(sentBody).not.toHaveProperty('created_by');
    expect(result.title).toBe('Reunion 2026');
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
        total: 500,
        recentGraduates: 50,
        mentors: 30,
        publicProfiles: 200,
        byDecade: { '2010s': 100 },
      },
    });
    const result = await getAlumniStatistics();
    expect(mockGet).toHaveBeenCalledWith('/alumni/statistics');
    expect(result.total).toBe(500);
    expect(result.mentors).toBe(30);
  });
});
