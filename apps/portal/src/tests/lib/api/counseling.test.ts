/**
 * Tests for lib/api/counseling.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchCounselingSessions,
  fetchStudentCounselingHistory,
  fetchUpcomingSessions,
  createCounselingSession,
  updateCounselingSession,
  completeSession,
  cancelSession,
  addSessionNote,
  scheduleFollowUp,
  getCounselingStats,
  fetchSchoolCounselingSessions,
  createSchoolCounselingSession,
  updateSessionStatus,
  fetchWelfareRecords,
  createWelfareRecord,
  updateWelfareStatus,
} from '@/lib/api/counseling';

const sampleSession = {
  id: 'cs1',
  tenant_id: 't1',
  student_id: 's1',
  counselor_id: 'c1',
  session_date: '2026-01-15',
  session_type: 'academic' as const,
  duration_minutes: 45,
  summary: 'Discussed study habits',
  is_confidential: false,
  status: 'completed' as const,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('api/counseling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
  });

  // ---- Fetch Functions ----

  it('fetchCounselingSessions calls GET /counseling/sessions', async () => {
    mockGet.mockResolvedValue({ data: [sampleSession] });
    const result = await fetchCounselingSessions({ studentId: 's1', status: 'completed' });
    expect(mockGet).toHaveBeenCalledWith('/counseling/sessions', {
      params: { studentId: 's1', status: 'completed', limit: 100 },
    });
    expect(result).toHaveLength(1);
    expect(result[0].session_type).toBe('academic');
  });

  it('fetchCounselingSessions without filters', async () => {
    mockGet.mockResolvedValue({ data: [] });
    await fetchCounselingSessions();
    expect(mockGet).toHaveBeenCalledWith('/counseling/sessions', {
      params: { limit: 100 },
    });
  });

  it('fetchStudentCounselingHistory calls GET /counseling/students/:id/history', async () => {
    mockGet.mockResolvedValue({ data: [sampleSession] });
    const result = await fetchStudentCounselingHistory('s1');
    expect(mockGet).toHaveBeenCalledWith('/counseling/students/s1/history');
    expect(result).toHaveLength(1);
  });

  it('fetchUpcomingSessions calls GET /counseling/counselors/:id/upcoming', async () => {
    mockGet.mockResolvedValue({ data: [{ ...sampleSession, status: 'scheduled' }] });
    const result = await fetchUpcomingSessions('c1');
    expect(mockGet).toHaveBeenCalledWith('/counseling/counselors/c1/upcoming');
    expect(result).toHaveLength(1);
  });

  it('exhausts every advertised counseling page without dropping records', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [{ ...sampleSession, id: 'page-tag-W008-100' }],
          meta: { hasMore: true, nextCursor: 'page-tag-W008-100' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ ...sampleSession, id: 'page-tag-W008-101' }],
          meta: { hasMore: false, nextCursor: null },
        },
      });

    const result = await fetchStudentCounselingHistory('student-W008');

    expect(result).not.toHaveLength(0);
    expect(result.map(({ id }) => id)).toEqual(['page-tag-W008-100', 'page-tag-W008-101']);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/counseling/students/student-W008/history', {
      params: { limit: 100, cursor: 'page-tag-W008-100' },
    });
  });

  it('rejects a repeated counseling cursor instead of returning a partial history', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [{ ...sampleSession, id: 'page-1' }],
          meta: { hasMore: true, nextCursor: 'stuck-cursor' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ ...sampleSession, id: 'page-2' }],
          meta: { hasMore: true, nextCursor: 'stuck-cursor' },
        },
      });

    await expect(fetchCounselingSessions()).rejects.toThrow(
      'Counseling records pagination did not advance its cursor'
    );
  });

  it('rejects an unbounded counseling materialization above the explicit ceiling', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: Array.from({ length: 10_001 }, (_, index) => ({
          ...sampleSession,
          id: `session-${index}`,
        })),
        meta: { hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchCounselingSessions()).rejects.toThrow(
      'Counseling records has more than 10000 matching rows'
    );
  });

  // ---- Mutation Functions ----

  it('createCounselingSession calls POST /counseling/sessions', async () => {
    mockPost.mockResolvedValue({ data: sampleSession });
    const result = await createCounselingSession({
      tenant_id: 't1',
      student_id: 's1',
      counselor_id: 'c1',
      session_date: '2026-01-15',
      session_type: 'academic',
      duration_minutes: 45,
      summary: 'Study habits',
      is_confidential: false,
      status: 'scheduled',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/counseling/sessions',
      expect.objectContaining({ student_id: 's1', session_type: 'academic' })
    );
    expect(result.id).toBe('cs1');
  });

  it('updateCounselingSession calls PATCH /counseling/sessions/:id', async () => {
    mockPatch.mockResolvedValue({ data: { ...sampleSession, notes: 'Edited W008' } });
    const result = await updateCounselingSession('cs1', { notes: 'Edited W008' });
    expect(mockPatch).toHaveBeenCalledWith('/counseling/sessions/cs1', { notes: 'Edited W008' });
    expect(result.notes).toBe('Edited W008');
  });

  it('completeSession calls POST /counseling/sessions/:id/complete', async () => {
    mockPost.mockResolvedValue({});
    await completeSession('cs1', 'Session completed successfully', 'Practice more');
    expect(mockPost).toHaveBeenCalledWith('/counseling/sessions/cs1/complete', {
      summary: 'Session completed successfully',
      recommendations: 'Practice more',
    });
  });

  it('cancelSession calls POST /counseling/sessions/:id/cancel', async () => {
    mockPost.mockResolvedValue({});
    await cancelSession('cs1', 'Student absent');
    expect(mockPost).toHaveBeenCalledWith('/counseling/sessions/cs1/cancel', {
      reason: 'Student absent',
    });
  });

  it('addSessionNote calls POST /counseling/sessions/:id/notes', async () => {
    mockPost.mockResolvedValue({
      data: { id: 'note1', session_id: 'cs1', note_type: 'observation' },
    });
    const result = await addSessionNote('cs1', {
      note_type: 'observation',
      content: 'Student showed improvement',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/counseling/sessions/cs1/notes',
      expect.objectContaining({ note_type: 'observation', content: 'Student showed improvement' })
    );
    expect(result.id).toBe('note1');
  });

  it('scheduleFollowUp calls POST /counseling/sessions/:id/follow-up', async () => {
    mockPost.mockResolvedValue({});
    await scheduleFollowUp('cs1', '2026-02-01');
    expect(mockPost).toHaveBeenCalledWith('/counseling/sessions/cs1/follow-up', {
      followUpDate: '2026-02-01',
    });
  });

  it('getCounselingStats calls GET /counseling/statistics', async () => {
    mockGet.mockResolvedValue({
      data: { totalSessions: 20, completedSessions: 15, byType: { academic: 10 }, upcoming: 5 },
    });
    const result = await getCounselingStats('c1');
    expect(mockGet).toHaveBeenCalledWith('/counseling/statistics', {
      params: { counselorId: 'c1' },
    });
    expect(result.totalSessions).toBe(20);
    expect(result.upcoming).toBe(5);
  });

  // ---- School-Based Counseling ----

  it('fetchSchoolCounselingSessions calls GET /counseling/sessions', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'scs1', student_id: 's1' }] });
    const result = await fetchSchoolCounselingSessions();
    expect(mockGet).toHaveBeenCalledWith('/counseling/sessions');
    expect(fetchSchoolCounselingSessions).toHaveLength(0);
    expect(result).toHaveLength(1);
  });

  it('createSchoolCounselingSession calls POST /counseling/sessions', async () => {
    mockPost.mockResolvedValue({ data: { id: 'scs2', student_id: 's2' } });
    const result = await createSchoolCounselingSession({
      student_id: 's2',
      date: '2026-01-20',
      type: 'behavioral',
      notes: 'Anger management',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/counseling/sessions',
      expect.objectContaining({ student_id: 's2', type: 'behavioral' })
    );
    expect(createSchoolCounselingSession).toHaveLength(1);
    expect(result.id).toBe('scs2');
  });

  it('updateSessionStatus routes completion through the guarded action', async () => {
    await updateSessionStatus('scs1', 'completed');
    expect(mockPost).toHaveBeenCalledWith('/counseling/sessions/scs1/complete', {});
    expect(mockPatch).not.toHaveBeenCalled();
  });

  it('updateSessionStatus routes cancellation through the guarded action', async () => {
    await updateSessionStatus('scs1', 'cancelled');
    expect(mockPost).toHaveBeenCalledWith('/counseling/sessions/scs1/cancel', {});
    expect(mockPatch).not.toHaveBeenCalled();
  });

  // ---- Welfare Records ----

  it('fetchWelfareRecords calls GET /counseling/welfare-records', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'wr1', student_id: 's1', category: 'mental_health', severity: 'medium' }],
    });
    const result = await fetchWelfareRecords();
    expect(mockGet).toHaveBeenCalledWith('/counseling/welfare-records', {
      params: { limit: 100 },
    });
    expect(fetchWelfareRecords).toHaveLength(0);
    expect(result).toHaveLength(1);
    expect(result[0].category).toBe('mental_health');
  });

  it('keeps an unresolved welfare case returned after the first page', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: [
          { id: 'wr1', student_id: 's1', category: 'social', severity: 'low', status: 'resolved' },
        ],
        meta: { hasMore: true, nextCursor: 'welfare-page-2' },
      })
      .mockResolvedValueOnce({
        data: [
          {
            id: 'wr101',
            student_id: 's2',
            category: 'health',
            severity: 'critical',
            status: 'open',
          },
        ],
        meta: { hasMore: false, nextCursor: null },
      });

    const result = await fetchWelfareRecords();

    expect(result.map((row) => row.id)).toEqual(['wr1', 'wr101']);
    expect(mockGet).toHaveBeenNthCalledWith(2, '/counseling/welfare-records', {
      params: { limit: 100, cursor: 'welfare-page-2' },
    });
  });

  it('createWelfareRecord calls POST /counseling/welfare-records', async () => {
    mockPost.mockResolvedValue({ data: { id: 'wr2', student_id: 's1' } });
    const result = await createWelfareRecord({
      student_id: 's1',
      category: 'family',
      severity: 'high',
      description: 'Home situation concerning',
      reported_by: 'teacher1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/counseling/welfare-records',
      expect.objectContaining({ category: 'family', severity: 'high' })
    );
    expect(createWelfareRecord).toHaveLength(1);
    expect(result.id).toBe('wr2');
  });

  it('updateWelfareStatus calls PATCH /counseling/welfare-records/:id', async () => {
    mockPatch.mockResolvedValue({});
    await updateWelfareStatus('wr1', 'resolved');
    expect(mockPatch).toHaveBeenCalledWith('/counseling/welfare-records/wr1', {
      status: 'resolved',
    });
  });
});
