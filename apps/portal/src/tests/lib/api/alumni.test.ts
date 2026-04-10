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
    mockPatch.mockResolvedValue({ data: { id: 'al1', current_occupation: 'Engineer' } });
    const result = await updateAlumni('al1', { current_occupation: 'Engineer' });
    expect(mockPatch).toHaveBeenCalledWith('/alumni/al1', { current_occupation: 'Engineer' });
    expect(result.current_occupation).toBe('Engineer');
  });

  it('fetchAlumni calls GET /alumni with params', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'al1' }] });
    const result = await fetchAlumni({ graduationYear: 2020, limit: 10 });
    expect(mockGet).toHaveBeenCalledWith('/alumni', { params: { graduationYear: 2020, limit: 10 } });
    expect(result).toHaveLength(1);
  });

  it('fetchAlumni works with no params', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchAlumni();
    expect(mockGet).toHaveBeenCalledWith('/alumni', { params: {} });
  });

  it('fetchAlumniById calls GET /alumni/:id', async () => {
    mockGet.mockResolvedValue({ data: { id: 'al1', graduation_year: 2022 } });
    const result = await fetchAlumniById('al1');
    expect(mockGet).toHaveBeenCalledWith('/alumni/al1');
    expect(result.graduation_year).toBe(2022);
  });

  // ---- Employment ----

  it('addAlumniEmployment calls POST /alumni/employment', async () => {
    mockPost.mockResolvedValue({ data: { id: 'emp1', company_name: 'Safaricom' } });
    const result = await addAlumniEmployment({
      alumni_id: 'al1',
      company_name: 'Safaricom',
      job_title: 'Engineer',
      start_date: '2024-01-01',
      is_current: true,
    });
    expect(mockPost).toHaveBeenCalledWith('/alumni/employment', expect.objectContaining({ company_name: 'Safaricom' }));
    expect(result.company_name).toBe('Safaricom');
  });

  it('updateAlumniEmployment calls PATCH /alumni/employment/:id', async () => {
    mockPatch.mockResolvedValue({ data: { id: 'emp1', is_current: false } });
    const result = await updateAlumniEmployment('emp1', { is_current: false });
    expect(mockPatch).toHaveBeenCalledWith('/alumni/employment/emp1', { is_current: false });
    expect(result.is_current).toBe(false);
  });

  // ---- Donations ----

  it('recordAlumniDonation calls POST /alumni/donations', async () => {
    mockPost.mockResolvedValue({ data: { id: 'don1', amount: 5000 } });
    const result = await recordAlumniDonation({
      tenant_id: 't1',
      alumni_id: 'al1',
      amount: 5000,
      currency: 'KES',
      donation_type: 'monetary',
      donation_date: '2026-01-01',
      is_anonymous: false,
      thank_you_sent: false,
    } as never);
    expect(mockPost).toHaveBeenCalledWith('/alumni/donations', expect.any(Object));
    expect(result.amount).toBe(5000);
  });

  it('markThankYouSent calls POST /alumni/donations/:id/thank-you', async () => {
    mockPost.mockResolvedValue({});
    await markThankYouSent('don1');
    expect(mockPost).toHaveBeenCalledWith('/alumni/donations/don1/thank-you');
  });

  it('fetchAlumniDonations calls GET /alumni/donations', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'don1' }] });
    const result = await fetchAlumniDonations({ alumniId: 'al1' });
    expect(mockGet).toHaveBeenCalledWith('/alumni/donations', { params: { alumniId: 'al1' } });
    expect(result).toHaveLength(1);
  });

  it('getAlumniDonationStats calls GET /alumni/donations/stats', async () => {
    mockGet.mockResolvedValue({
      data: { totalDonations: 10, totalAmount: 50000, byType: { monetary: 8, inKind: 2, scholarship: 0, infrastructure: 0 } },
    });
    const result = await getAlumniDonationStats(2026);
    expect(mockGet).toHaveBeenCalledWith('/alumni/donations/stats', { params: { year: 2026 } });
    expect(result.totalAmount).toBe(50000);
    expect(result.byType.monetary).toBe(8);
  });

  // ---- Events ----

  it('createAlumniEvent calls POST /alumni/events', async () => {
    mockPost.mockResolvedValue({ data: { id: 'ev1', title: 'Reunion 2026' } });
    const result = await createAlumniEvent({
      tenant_id: 't1',
      title: 'Reunion 2026',
      event_date: '2026-12-01',
      event_type: 'reunion',
      is_published: true,
      created_by: 'user1',
    });
    expect(mockPost).toHaveBeenCalledWith('/alumni/events', expect.objectContaining({ title: 'Reunion 2026' }));
    expect(result.title).toBe('Reunion 2026');
  });

  it('fetchAlumniEvents calls GET /alumni/events', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'ev1', title: 'Networking' }] });
    const result = await fetchAlumniEvents({ isPublished: true, limit: 5 });
    expect(mockGet).toHaveBeenCalledWith('/alumni/events', { params: { isPublished: true, limit: 5 } });
    expect(result[0].title).toBe('Networking');
  });

  // ---- Statistics ----

  it('getAlumniStatistics calls GET /alumni/statistics', async () => {
    mockGet.mockResolvedValue({
      data: { total: 500, recentGraduates: 50, mentors: 30, publicProfiles: 200, byDecade: { '2010s': 100 } },
    });
    const result = await getAlumniStatistics();
    expect(mockGet).toHaveBeenCalledWith('/alumni/statistics');
    expect(result.total).toBe(500);
    expect(result.mentors).toBe(30);
  });
});
