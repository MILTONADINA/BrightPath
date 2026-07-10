// Institution API — Pre-Primary / Kindergarten (ECD)
import { backendApi } from '../backendApi';

// ---- Types ----

export interface DevelopmentalMilestone {
  id: string;
  tenant_id: string;
  name: string;
  domain: 'cognitive' | 'language' | 'physical' | 'social_emotional' | 'self_help' | 'creative';
  age_range_months_min?: number;
  age_range_months_max?: number;
  description?: string;
  indicators?: string[];
  created_at: string;
}

export interface ChildMilestoneProgress {
  id: string;
  tenant_id: string;
  student_id: string;
  milestone_id: string;
  status: 'not_started' | 'emerging' | 'developing' | 'achieved';
  observed_date?: string;
  notes?: string;
  recorded_by: string;
  created_at: string;
  milestone?: DevelopmentalMilestone;
}

export interface DailyActivityReport {
  id: string;
  tenant_id: string;
  student_id: string;
  report_date: string;
  mood: 'happy' | 'content' | 'fussy' | 'tired' | 'unwell';
  activities_summary?: string;
  learning_highlights?: string;
  areas_to_work_on?: string;
  bathroom_notes?: string;
  nap_summary?: string;
  meal_summary?: string;
  teacher_notes?: string;
  sent_to_parent: boolean;
  sent_at?: string;
  created_by: string;
  created_at: string;
}

export interface FeedingLog {
  id: string;
  tenant_id: string;
  student_id: string;
  log_date: string;
  meal_type: 'breakfast' | 'morning_snack' | 'lunch' | 'afternoon_snack' | 'other';
  amount_eaten: 'none' | 'little' | 'half' | 'most' | 'all';
  food_items?: string;
  notes?: string;
  recorded_by: string;
  created_at: string;
}

export interface NapLog {
  id: string;
  tenant_id: string;
  student_id: string;
  log_date: string;
  start_time: string;
  end_time?: string;
  quality: 'peaceful' | 'restless' | 'did_not_sleep';
  notes?: string;
  recorded_by: string;
  created_at: string;
}

export interface ToiletTrainingLog {
  id: string;
  tenant_id: string;
  student_id: string;
  log_date: string;
  log_time: string;
  event_type: 'potty_attempt' | 'success' | 'accident';
  initiated_by: 'child' | 'caregiver';
  notes?: string;
  recorded_by: string;
  created_at: string;
}

export interface ActivityAssessment {
  id: string;
  tenant_id: string;
  student_id: string;
  activity_type: 'play' | 'art' | 'music' | 'sensory' | 'social' | 'cognitive' | 'language';
  activity_name: string;
  assessment_date: string;
  score?: number;
  max_score?: number;
  engagement_level?: 'high' | 'moderate' | 'low' | 'disengaged';
  skill_demonstrated?: string[];
  observations?: string;
  notes?: string;
  assessed_by: string;
  created_at: string;
  student?: {
    first_name: string;
    last_name: string;
  };
}

export interface ActivityAssessmentStats {
  total_assessments: number;
  average_score: number;
  completion_rate: number;
  by_activity_type: Array<{ type: string; count: number; avg_score: number }>;
  todayActivities: number;
  highEngagement: number;
}

export interface ActiveStudent {
  id: string;
  student_number: string;
  first_name: string;
  last_name: string;
  class_id?: string;
  class_name?: string;
  date_of_birth?: string;
  enrollment_date?: string;
}

// ---- API functions ----

export async function fetchDevelopmentalMilestones(
  domain?: string
): Promise<DevelopmentalMilestone[]> {
  const { data } = await backendApi.get<DevelopmentalMilestone[]>(
    '/institution/pre-primary/milestones',
    { params: domain ? { domain } : undefined }
  );
  return data;
}

export async function fetchChildMilestoneProgress(
  studentId: string
): Promise<ChildMilestoneProgress[]> {
  const { data } = await backendApi.get<ChildMilestoneProgress[]>(
    `/institution/pre-primary/students/${studentId}/milestones`
  );
  return data;
}

export async function recordMilestoneProgress(
  input: {
    student_id: string;
    milestone_id: string;
    status: ChildMilestoneProgress['status'];
    observed_date?: string;
    notes?: string;
  }
): Promise<ChildMilestoneProgress> {
  const { data } = await backendApi.post<ChildMilestoneProgress>(
    '/institution/pre-primary/milestones/progress',
    input
  );
  return data;
}

export async function fetchDailyActivityReports(
  studentId?: string,
  date?: string
): Promise<DailyActivityReport[]> {
  const { data } = await backendApi.get<DailyActivityReport[]>(
    '/institution/pre-primary/activity-reports',
    { params: { studentId, date } }
  );
  return data;
}

export async function createDailyActivityReport(
  input: Omit<DailyActivityReport, 'id' | 'tenant_id' | 'created_at'>
): Promise<DailyActivityReport> {
  const { data } = await backendApi.post<DailyActivityReport>(
    '/institution/pre-primary/activity-reports',
    input
  );
  return data;
}

export async function recordFeedingLog(
  input: Omit<FeedingLog, 'id' | 'tenant_id' | 'created_at'>
): Promise<FeedingLog> {
  const { data } = await backendApi.post<FeedingLog>(
    '/institution/pre-primary/feeding-logs',
    input
  );
  return data;
}

export async function recordNapLog(
  input: Omit<NapLog, 'id' | 'tenant_id' | 'created_at'>
): Promise<NapLog> {
  const { data } = await backendApi.post<NapLog>(
    '/institution/pre-primary/nap-logs',
    input
  );
  return data;
}

export async function fetchToiletTrainingLogs(
  studentId: string,
  startDate?: string,
  endDate?: string
): Promise<ToiletTrainingLog[]> {
  // Backend returns the raw toilet_training_logs row (`type`/`prompted`), not the
  // event_type/initiated_by the UI reads — map so stats aren't zero / render won't throw.
  const { data } = await backendApi.get<Array<ToiletTrainingLog & { type: string; prompted?: boolean }>>(
    `/institution/pre-primary/students/${studentId}/toilet-logs`,
    { params: { startDate, endDate } }
  );
  return (data ?? []).map((r) => ({
    ...r,
    event_type: r.type as ToiletTrainingLog['event_type'],
    initiated_by: r.prompted === false ? 'child' : 'caregiver',
  }));
}

export async function recordToiletTrainingLog(
  input: Omit<ToiletTrainingLog, 'id' | 'tenant_id' | 'created_at' | 'recorded_by'> & { type: string }
): Promise<ToiletTrainingLog> {
  const { data } = await backendApi.post<ToiletTrainingLog>(
    '/institution/pre-primary/toilet-logs',
    input
  );
  return data;
}

export async function getPrePrimaryStats(): Promise<{
  totalMilestoneRecords: number;
  todayReports: number;
}> {
  const { data } = await backendApi.get<{
    totalMilestoneRecords: number;
    todayReports: number;
  }>('/institution/pre-primary/stats');
  return data;
}

export async function fetchActiveStudents(): Promise<ActiveStudent[]> {
  const { data } = await backendApi.get<ActiveStudent[]>(
    '/institution/pre-primary/active-students'
  );
  return data;
}

export async function fetchActivityAssessments(
  studentId?: string
): Promise<ActivityAssessment[]> {
  const { data } = await backendApi.get<ActivityAssessment[]>(
    '/institution/pre-primary/activity-assessments',
    // Backend reads @Query('student_id') (snake_case); sending camelCase here
    // silently drops the per-child filter and returns ALL tenant assessments.
    { params: studentId ? { student_id: studentId } : undefined }
  );
  return data;
}

// Mirrors CreateActivityAssessmentDto — assessed_by/tenant_id are server-derived
// from the JWT and must NOT be sent by the client.
export interface CreateActivityAssessmentInput {
  student_id: string;
  activity_type: ActivityAssessment['activity_type'];
  activity_name?: string;
  engagement_level?: ActivityAssessment['engagement_level'];
  skill_demonstrated?: string[];
  observations?: string;
  notes?: string;
  score?: number;
  assessment_date?: string;
}

export async function createActivityAssessment(
  input: CreateActivityAssessmentInput
): Promise<ActivityAssessment> {
  const { data } = await backendApi.post<ActivityAssessment>(
    '/institution/pre-primary/activity-assessments',
    input
  );
  return data;
}

export async function getActivityAssessmentStats(
  studentId?: string
): Promise<ActivityAssessmentStats> {
  const { data } = await backendApi.get<ActivityAssessmentStats>(
    '/institution/pre-primary/activity-assessments/stats',
    { params: studentId ? { studentId } : undefined }
  );
  return data;
}
