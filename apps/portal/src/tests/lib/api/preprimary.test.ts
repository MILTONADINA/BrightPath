/**
 * Tests for lib/api/preprimary.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));

import {
  fetchEcdChildren,
  fetchFeedingLogs,
  fetchNapLogs,
  logMeal,
  logNap,
  fetchTodaysReports,
  fetchChildReport,
  saveDailyActivityReport,
  sendDailyReportToParent,
  fetchDevelopmentalMilestones,
  fetchChildMilestoneProgress,
  recordMilestoneProgress,
  fetchDailyReportStats,
  fetchECDAttendanceToday,
  fetchECDSchedule,
} from '@/lib/api/preprimary';

describe('api/preprimary', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
  });

  // ---- fetchEcdChildren ----

  it('fetchEcdChildren calls GET /institution/pre-primary/active-students', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'child1', first_name: 'Amara', last_name: 'Osei' },
        { id: 'child2', first_name: 'Fatuma', last_name: 'Ali' },
      ],
    });
    const result = await fetchEcdChildren();
    expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/active-students');
    expect(result).toHaveLength(2);
    expect(result[0].first_name).toBe('Amara');
  });

  // ---- fetchFeedingLogs ----

  it('fetchFeedingLogs calls GET /institution/pre-primary/students/:id/feeding-logs with date', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'fl1', meal_type: 'lunch', ate_amount: 'all', meal_time: '12:00' }],
    });
    const result = await fetchFeedingLogs('child1', '2026-01-15');
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/pre-primary/students/child1/feeding-logs',
      { params: { date: '2026-01-15' } }
    );
    expect(result[0].meal_type).toBe('lunch');
  });

  // ---- fetchNapLogs ----

  it('fetchNapLogs calls GET /institution/pre-primary/students/:id/nap-logs with date', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'nl1', nap_start: '13:00', nap_end: '14:30', quality: 'good' }],
    });
    const result = await fetchNapLogs('child1', '2026-01-15');
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/pre-primary/students/child1/nap-logs',
      { params: { date: '2026-01-15' } }
    );
    expect(result[0].quality).toBe('good');
  });

  // ---- logMeal ----

  it('logMeal posts to /institution/pre-primary/feeding-logs', async () => {
    const formData = { meal_type: 'breakfast', ate_amount: 'half', food_items: 'porridge', notes: '' };
    await logMeal('t1', 'child1', '2026-01-15', '08:00', formData);
    // Body maps to RecordFeedingLogDto: feeding_time + log_date + amount_eaten.
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/pre-primary/feeding-logs',
      {
        student_id: 'child1',
        feeding_time: '2026-01-15T08:00',
        log_date: '2026-01-15',
        meal_type: 'breakfast',
        amount_eaten: 'half',
        food_items: 'porridge',
        notes: undefined,
      }
    );
  });

  // ---- logNap ----

  it('logNap posts ISO datetimes to /institution/pre-primary/nap-logs', async () => {
    const formData = { nap_start: '13:00', nap_end: '14:00', quality: 'good', notes: 'Slept well' };
    await logNap('t1', 'child1', '2026-01-15', formData);
    // RecordNapLogDto start_time/end_time are @IsDateString — bare "HH:mm" 400s, so
    // logNap builds full ISO datetimes from `date` (mirrors logMeal's feeding_time).
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/pre-primary/nap-logs',
      {
        student_id: 'child1',
        log_date: '2026-01-15',
        start_time: '2026-01-15T13:00:00',
        end_time: '2026-01-15T14:00:00',
        quality: 'good',
        notes: 'Slept well',
      }
    );
  });

  it('logNap omits end_time when nap_end is blank (no bare-time 400)', async () => {
    const formData = { nap_start: '13:00', nap_end: '', quality: '', notes: '' };
    await logNap('t1', 'child1', '2026-01-15', formData);
    expect(mockPost).toHaveBeenCalledWith(
      '/institution/pre-primary/nap-logs',
      {
        student_id: 'child1',
        log_date: '2026-01-15',
        start_time: '2026-01-15T13:00:00',
        end_time: undefined,
        quality: undefined,
        notes: undefined,
      }
    );
  });

  // ---- fetchTodaysReports ----

  it('fetchTodaysReports calls GET /institution/pre-primary/activity-reports with date', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'r1', student_id: 'child1', report_date: '2026-01-15', sent_to_parent: false }],
    });
    const result = await fetchTodaysReports('t1', '2026-01-15');
    expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-reports', {
      params: { date: '2026-01-15' },
    });
    expect(result[0].sent_to_parent).toBe(false);
  });

  // ---- fetchChildReport ----

  it('fetchChildReport calls GET /institution/pre-primary/activity-reports filtered to one student/date', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'r1', student_id: 'child1', mood: 'happy', highlights: 'Great day' }],
    });
    const result = await fetchChildReport('child1', '2026-01-15');
    expect(mockGet).toHaveBeenCalledWith(
      '/institution/pre-primary/activity-reports',
      { params: { studentId: 'child1', date: '2026-01-15' } }
    );
    expect(result?.mood).toBe('happy');
  });

  it('fetchChildReport returns null when no report exists', async () => {
    mockGet.mockResolvedValue({ data: [] });
    const result = await fetchChildReport('child1', '2026-01-15');
    expect(result).toBeNull();
  });

  // ---- saveDailyActivityReport ----

  it('saveDailyActivityReport posts to /preprimary/students/:id/daily-report', async () => {
    const formData = {
      mood: 'happy',
      highlights: 'Great art class',
      areas_to_work_on: 'counting',
      teacher_notes: 'Good focus',
      meals_summary: 'Ate well',
      nap_summary: 'Slept 1.5h',
      bathroom_notes: '',
    };
    await saveDailyActivityReport('t1', 'child1', '2026-01-15', formData);
    expect(mockPost).toHaveBeenCalledWith(
      '/preprimary/students/child1/daily-report',
      { date: '2026-01-15', ...formData }
    );
  });

  // ---- sendDailyReportToParent ----

  it('sendDailyReportToParent posts to /preprimary/students/:id/daily-report/send', async () => {
    await sendDailyReportToParent('child1', '2026-01-15');
    expect(mockPost).toHaveBeenCalledWith(
      '/preprimary/students/child1/daily-report/send',
      { date: '2026-01-15' }
    );
  });

  // ---- fetchDevelopmentalMilestones ----

  it('fetchDevelopmentalMilestones calls GET /institution/pre-primary/milestones', async () => {
    mockGet.mockResolvedValue({
      data: [
        { id: 'm1', domain: 'cognitive', milestone_name: 'Counts to 10' },
        { id: 'm2', domain: 'motor', milestone_name: 'Holds pencil' },
      ],
    });
    const result = await fetchDevelopmentalMilestones();
    expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/milestones');
    expect(result).toHaveLength(2);
    expect(result[0].domain).toBe('cognitive');
  });

  // ---- fetchChildMilestoneProgress ----

  it('fetchChildMilestoneProgress calls GET /institution/pre-primary/students/:id/milestones', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'mp1', student_id: 'child1', milestone_id: 'm1', status: 'achieved' }],
    });
    const result = await fetchChildMilestoneProgress('child1');
    expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/students/child1/milestones');
    expect(result[0].status).toBe('achieved');
  });

  // ---- recordMilestoneProgress ----

  it('recordMilestoneProgress posts to /preprimary/students/:id/milestone-progress', async () => {
    await recordMilestoneProgress({
      tenantId: 't1',
      studentId: 'child1',
      milestoneId: 'm1',
      status: 'in_progress',
      notes: 'Getting better',
      assessedBy: 'teacher1',
    });
    expect(mockPost).toHaveBeenCalledWith(
      '/preprimary/students/child1/milestone-progress',
      { milestoneId: 'm1', status: 'in_progress', notes: 'Getting better' }
    );
  });

  // ---- fetchDailyReportStats ----

  it('fetchDailyReportStats calls GET /institution/pre-primary/activity-reports/stats', async () => {
    mockGet.mockResolvedValue({ data: { completed: 12 } });
    const result = await fetchDailyReportStats('t1', '2026-01-15');
    expect(mockGet).toHaveBeenCalledWith('/institution/pre-primary/activity-reports/stats', {
      params: { date: '2026-01-15' },
    });
    expect(result.completed).toBe(12);
  });

  // ---- fetchECDAttendanceToday ----

  it('fetchECDAttendanceToday returns an honest empty summary (no backend call)', async () => {
    // Build-decision GUARD: no teacher-callable ECD attendance summary exists,
    // so this resolves to zeros without hitting a 404/403 route. The dashboard
    // falls back to its child-count tile.
    const result = await fetchECDAttendanceToday('2026-01-15');
    expect(mockGet).not.toHaveBeenCalled();
    expect(result).toEqual({ total: 0, present: 0, absent: 0, date: '2026-01-15' });
  });

  // ---- fetchECDSchedule ----

  it('fetchECDSchedule returns an honest empty list (no backend call)', async () => {
    // Build-decision GUARD: no `schedule` table/route exists, so this resolves
    // to []. The dashboard renders its built-in defaultSchedule when empty.
    const result = await fetchECDSchedule('2026-01-15');
    expect(mockGet).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });
});
