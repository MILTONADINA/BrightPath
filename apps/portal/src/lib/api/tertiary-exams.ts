/**
 * Tertiary Exams API Service
 *
 * For university/college exam periods, registrations, timetables, venues.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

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

export async function fetchExamPeriods(semesterId?: string) {
  const { data } = await backendApi.get('/university/exams/periods', {
    params: semesterId ? { semesterId } : undefined,
  });
  return data;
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

export async function fetchTertiaryExamTimetable(examPeriodId?: string) {
  const { data } = await backendApi.get('/university/exams/timetable', {
    params: examPeriodId ? { examPeriodId } : undefined,
  });
  return data;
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
