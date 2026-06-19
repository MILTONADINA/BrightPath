/**
 * Preprimary (ECD) API Service
 *
 * Handles early childhood development operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface ChildInfo {
  id: string;
  first_name: string;
  last_name: string;
}

export interface FeedingLog {
  id: string;
  student_id: string;
  log_date: string;
  meal_type: string;
  meal_time: string;
  ate_amount: string;
  food_items?: string;
  notes?: string;
  recorded_by?: string;
}

export interface NapLog {
  id: string;
  student_id: string;
  log_date: string;
  nap_start: string;
  nap_end?: string;
  duration_minutes?: number;
  quality: string;
  notes?: string;
  recorded_by?: string;
}

export interface MealFormData {
  meal_type: string;
  ate_amount: string;
  food_items: string;
  notes: string;
}

export interface NapFormData {
  nap_start: string;
  nap_end: string;
  quality: string;
  notes: string;
}

// ============================================================================
// MEALS & NAPS PAGE
// ============================================================================

export async function fetchEcdChildren(_tenantId?: string): Promise<ChildInfo[]> {
  const { data } = await backendApi.get<ChildInfo[]>('/preprimary/children');
  return data;
}

export async function fetchFeedingLogs(
  studentId: string,
  date: string
): Promise<FeedingLog[]> {
  const { data } = await backendApi.get<FeedingLog[]>(
    `/preprimary/students/${studentId}/feeding-logs`,
    { params: { date } }
  );
  return data;
}

export async function fetchNapLogs(studentId: string, date: string): Promise<NapLog[]> {
  const { data } = await backendApi.get<NapLog[]>(
    `/preprimary/students/${studentId}/nap-logs`,
    { params: { date } }
  );
  return data;
}

export async function logMeal(
  _tenantId: string, studentId: string, date: string,
  mealTime: string, formData: MealFormData, _recordedBy?: string
): Promise<void> {
  await backendApi.post(`/institution/pre-primary/feeding-logs`, {
    student_id: studentId,
    feeding_time: `${date}T${mealTime}`,
    log_date: date,
    meal_type: formData.meal_type,
    amount_eaten: formData.ate_amount,
    food_items: formData.food_items || undefined,
    notes: formData.notes || undefined,
  });
}

export async function logNap(
  _tenantId: string, studentId: string, date: string,
  formData: NapFormData, _recordedBy?: string
): Promise<void> {
  await backendApi.post(`/institution/pre-primary/nap-logs`, {
    student_id: studentId,
    log_date: date,
    start_time: formData.nap_start,
    end_time: formData.nap_end || undefined,
    quality: formData.quality || undefined,
    notes: formData.notes || undefined,
  });
}

// ============================================================================
// DAILY REPORTS PAGE
// ============================================================================

export interface DailyActivityReport {
  id: string;
  student_id: string;
  report_date: string;
  mood?: string;
  highlights?: string;
  areas_to_work_on?: string;
  teacher_notes?: string;
  bathroom_notes?: string;
  sent_to_parent: boolean;
  sent_at?: string;
  students?: {
    first_name: string;
    last_name: string;
  };
}

export interface DailyReportFormData {
  mood: string;
  highlights: string;
  areas_to_work_on: string;
  teacher_notes: string;
  meals_summary: string;
  nap_summary: string;
  bathroom_notes: string;
}

export async function fetchTodaysReports(
  _tenantId: string,
  date: string
): Promise<DailyActivityReport[]> {
  const { data } = await backendApi.get<DailyActivityReport[]>(
    '/preprimary/daily-reports',
    { params: { date } }
  );
  return data;
}

export async function fetchChildReport(
  studentId: string,
  date: string
): Promise<DailyActivityReport | null> {
  const { data } = await backendApi.get<DailyActivityReport | null>(
    `/preprimary/students/${studentId}/daily-report`,
    { params: { date } }
  );
  return data;
}

export async function saveDailyActivityReport(
  _tenantId: string,
  studentId: string,
  date: string,
  formData: DailyReportFormData,
  _createdBy?: string
): Promise<void> {
  await backendApi.post(`/preprimary/students/${studentId}/daily-report`, {
    date,
    ...formData,
  });
}

export async function sendDailyReportToParent(
  studentId: string,
  date: string
): Promise<void> {
  await backendApi.post(`/preprimary/students/${studentId}/daily-report/send`, { date });
}

// ============================================================================
// DEVELOPMENTAL MILESTONES PAGE
// ============================================================================

export interface DevelopmentalMilestone {
  id: string;
  domain: string;
  milestone_name: string;
  description?: string;
  age_range_months_min?: number;
  age_range_months_max?: number;
  is_active?: boolean;
}

export interface ChildMilestoneProgress {
  id: string;
  student_id: string;
  milestone_id: string;
  status: string;
  notes?: string;
  observed_date?: string;
  assessed_by?: string;
}

export async function fetchDevelopmentalMilestones(
  _tenantId?: string
): Promise<DevelopmentalMilestone[]> {
  const { data } = await backendApi.get<DevelopmentalMilestone[]>(
    '/preprimary/developmental-milestones'
  );
  return data;
}

export async function fetchChildMilestoneProgress(
  studentId: string
): Promise<ChildMilestoneProgress[]> {
  const { data } = await backendApi.get<ChildMilestoneProgress[]>(
    `/preprimary/students/${studentId}/milestone-progress`
  );
  return data;
}

export async function recordMilestoneProgress(params: {
  tenantId: string;
  studentId: string;
  milestoneId: string;
  status: string;
  notes: string;
  assessedBy: string;
}): Promise<void> {
  await backendApi.post(
    `/preprimary/students/${params.studentId}/milestone-progress`,
    {
      milestoneId: params.milestoneId,
      status: params.status,
      notes: params.notes,
    }
  );
}

export async function fetchDailyReportStats(
  _tenantId: string,
  date: string
): Promise<{ completed: number }> {
  const { data } = await backendApi.get<{ completed: number }>(
    '/preprimary/daily-reports/stats',
    { params: { date } }
  );
  return data;
}

// ============================================================================
// ECD ATTENDANCE
// ============================================================================

export interface ECDAttendanceStats {
  total: number;
  present: number;
  absent: number;
  date: string;
}

export async function fetchECDAttendanceToday(
  date: string
): Promise<ECDAttendanceStats> {
  const { data } = await backendApi.get<ECDAttendanceStats>(
    '/preprimary/attendance/today',
    { params: { date } }
  );
  return data;
}

// ============================================================================
// ECD DAILY SCHEDULE
// ============================================================================

export interface ECDScheduleItem {
  time: string;
  activity: string;
  status: 'completed' | 'in_progress' | 'upcoming';
}

export async function fetchECDSchedule(
  date: string
): Promise<ECDScheduleItem[]> {
  const { data } = await backendApi.get<ECDScheduleItem[]>(
    '/preprimary/schedule',
    { params: { date } }
  );
  return data;
}

