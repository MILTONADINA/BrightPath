/**
 * Tertiary Exams API Service
 *
 * For university/college exam periods, registrations, timetables, venues.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import axios from 'axios';
import { backendApi } from './backendApi';

/**
 * Tertiary exam endpoints are not yet implemented on the backend.
 * Treat 404 (feature absent) as an empty result so pages render an
 * empty state instead of a hard error / crash.
 */
function emptyOn404<T>(error: unknown, fallback: T): T {
  if (axios.isAxiosError(error) && error.response?.status === 404) {
    return fallback;
  }
  throw error;
}

// ============================================================================
// TYPES
// ============================================================================

export interface ExamPeriodInput {
  semester_id: string;
  name: string;
  start_date: string;
  end_date: string;
  [key: string]: unknown;
}

export interface ExamRegistrationInput {
  exam_period_id: string;
  course_registration_id: string;
  [key: string]: unknown;
}

export interface ExamTimetableInput {
  exam_period_id: string;
  course_offering_id: string;
  exam_date: string;
  start_time: string;
  end_time: string;
  [key: string]: unknown;
}

export interface ExamVenueInput {
  venue_name: string;
  capacity: number;
  location?: string;
  is_active?: boolean;
  [key: string]: unknown;
}

export interface InvigilatorInput {
  tertiary_exam_timetable_id: string;
  staff_id: string;
  exam_venue_id?: string;
  [key: string]: unknown;
}

// ============================================================================
// EXAM PERIODS
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchExamPeriods(semesterId?: string): Promise<any[]> {
  try {
    const { data } = await backendApi.get('/university/exams/periods', {
      params: semesterId ? { semesterId } : undefined,
    });
    return Array.isArray(data) ? data : (data?.data ?? []);
  } catch (error) {
    return emptyOn404(error, []);
  }
}

export async function createExamPeriod(period: ExamPeriodInput) {
  const { data } = await backendApi.post('/university/exams/periods', period);
  return data;
}

// ============================================================================
// EXAM REGISTRATIONS
// ============================================================================

export async function fetchExamRegistrations(examPeriodId?: string, studentId?: string) {
  const { data } = await backendApi.get('/university/exams/registrations', {
    params: { examPeriodId, studentId },
  });
  return data;
}

export async function registerForExam(registration: ExamRegistrationInput) {
  const { data } = await backendApi.post('/university/exams/registrations', registration);
  return data;
}

// ============================================================================
// EXAM TIMETABLE
// ============================================================================

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchTertiaryExamTimetable(examPeriodId?: string): Promise<any[]> {
  try {
    const { data } = await backendApi.get('/university/exams/timetable', {
      params: examPeriodId ? { examPeriodId } : undefined,
    });
    return Array.isArray(data) ? data : (data?.data ?? []);
  } catch (error) {
    return emptyOn404(error, []);
  }
}

export async function createExamTimetableEntry(entry: ExamTimetableInput) {
  const { data } = await backendApi.post('/university/exams/timetable', entry);
  return data;
}

// ============================================================================
// EXAM VENUES
// ============================================================================

export async function fetchExamVenues() {
  const { data } = await backendApi.get('/university/exams/venues');
  return data;
}

export async function createExamVenue(venue: ExamVenueInput) {
  const { data } = await backendApi.post('/university/exams/venues', venue);
  return data;
}

// ============================================================================
// EXAM INVIGILATORS
// ============================================================================

export async function fetchExamInvigilators(timetableId?: string) {
  const { data } = await backendApi.get('/university/exams/invigilators', {
    params: timetableId ? { timetableId } : undefined,
  });
  return data;
}

export async function assignInvigilator(assignment: InvigilatorInput) {
  const { data } = await backendApi.post('/university/exams/invigilators', assignment);
  return data;
}
