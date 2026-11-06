/**
 * Preprimary (ECD) API Service
 *
 * Handles early childhood development operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// --- TYPES ---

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

// --- MEALS & NAPS PAGE ---

export async function fetchEcdChildren(_tenantId?: string): Promise<ChildInfo[]> {
  // Canonical roster read pre-primary/active-students (old /preprimary/children
  // 404s); projects id/first_name/last_name (+admission_number), a ChildInfo superset.
  const { data } = await backendApi.get<ChildInfo[]>(
    '/institution/pre-primary/active-students'
  );
  return data;
}

export async function fetchFeedingLogs(
  studentId: string,
  date: string
): Promise<FeedingLog[]> {
  const { data } = await backendApi.get<FeedingLog[]>(
    `/institution/pre-primary/students/${studentId}/feeding-logs`,
    { params: { date } }
  );
  return data;
}

export async function fetchNapLogs(studentId: string, date: string): Promise<NapLog[]> {
  const { data } = await backendApi.get<NapLog[]>(
    `/institution/pre-primary/students/${studentId}/nap-logs`,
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
    // RecordNapLogDto start_time/end_time are @IsDateString — build full ISO from `date` (logMeal does the same; bare "HH:mm" 400s).
    start_time: `${date}T${formData.nap_start}:00`,
    end_time: formData.nap_end ? `${date}T${formData.nap_end}:00` : undefined,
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
  created_at?: string; // daily_activity_reports.created_at (@db.Timestamptz)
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
  // Canonical list read (old /preprimary/daily-reports 404s). Staff may omit
  // studentId to pull the whole tenant's reports for the day.
  const { data } = await backendApi.get<DailyActivityReport[]>(
    '/institution/pre-primary/activity-reports',
    { params: { date } }
  );
  return data;
}

export async function fetchChildReport(
  studentId: string,
  date: string
): Promise<DailyActivityReport | null> {
  // No single-report GET; reuse the list read filtered to one student+date
  // (@@unique[student_id, report_date] → ≤1 row) and collapse to first|null.
  const { data } = await backendApi.get<DailyActivityReport[]>(
    '/institution/pre-primary/activity-reports',
    { params: { studentId, date } }
  );
  return data?.[0] ?? null;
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

// --- DEVELOPMENTAL MILESTONES PAGE ---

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
  // Canonical read (old /preprimary/developmental-milestones 404s).
  const { data } = await backendApi.get<DevelopmentalMilestone[]>(
    '/institution/pre-primary/milestones'
  );
  return data;
}

export async function fetchChildMilestoneProgress(
  studentId: string
): Promise<ChildMilestoneProgress[]> {
  // Canonical read (old /preprimary/students/:id/milestone-progress 404s).
  const { data } = await backendApi.get<ChildMilestoneProgress[]>(
    `/institution/pre-primary/students/${studentId}/milestones`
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
  // Canonical read, built to back this dashboard tile (old
  // /preprimary/daily-reports/stats 404s).
  const { data } = await backendApi.get<{ completed: number }>(
    '/institution/pre-primary/activity-reports/stats',
    { params: { date } }
  );
  return data;
}

// --- ECD ATTENDANCE ---

export interface ECDAttendanceStats {
  total: number;
  present: number;
  absent: number;
  date: string;
}

export async function fetchECDAttendanceToday(
  date: string
): Promise<ECDAttendanceStats> {
  // Build-decision (GUARD): no teacher-callable ECD attendance-summary route
  // (the school-wide /attendance/stats/school is school-leadership-only, see
  // ATTENDANCE_SCHOOL_WIDE_READ_ROLES in backend/src/attendance/attendance-access.ts → 403).
  // Return an honest empty summary; ECDDashboard falls back to children.length.
  return { total: 0, present: 0, absent: 0, date };
}

// --- ECD DAILY SCHEDULE ---

export interface ECDScheduleItem {
  time: string;
  activity: string;
  status: 'completed' | 'in_progress' | 'upcoming';
}

export async function fetchECDSchedule(
  _date: string
): Promise<ECDScheduleItem[]> {
  // Build-decision (GUARD): no backing table/service (no schedule model), so
  // /preprimary/schedule 404s. Return empty; ECDDashboard renders defaultSchedule.
  return [];
}

