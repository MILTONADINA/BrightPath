import { backendApi } from '@/lib/api/backend-api-client';
import { errorCode, type Appointment } from '../structure-versions/structureVersionsApi';

/**
 * features/feature-62 FR-018 (BP-TERTIARY-UNIT-APPOINT-001): read-only portal
 * client for academic-office appointment facts on the department-chair
 * dashboard. An appointment is a fact that grants nothing; office-dependent
 * operations are rechecked by the server on every request, so an ended or
 * expired office is refused even when stale grant data remains. The status
 * computed here is a display label only, never an authorization decision.
 */

export interface AppointmentFact extends Appointment {
  organization_id: string;
  supersedes_id: string | null;
  policy_ref: string;
  end_reason: string | null;
  created_at: string;
}

export interface AppointmentFactPage {
  data: AppointmentFact[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/** Page size requested; the backend never returns more than 100. */
export const APPOINTMENT_PAGE_SIZE = 50;

export async function fetchAppointmentFacts(
  organizationId: string,
  cursor?: string | null,
): Promise<AppointmentFactPage> {
  const { data } = await backendApi.get<AppointmentFactPage>('/university/appointments', {
    params: {
      organization_id: organizationId,
      limit: APPOINTMENT_PAGE_SIZE,
      ...(cursor ? { cursor } : {}),
    },
  });
  return data;
}

export type AppointmentStatus = 'current' | 'ended' | 'expired' | 'not_started';

/** Display label of an appointment's interval at `now` (server rechecks independently). */
export function appointmentStatus(a: AppointmentFact, now: Date = new Date()): AppointmentStatus {
  if (a.ended_at && new Date(a.ended_at).getTime() <= now.getTime()) return 'ended';
  if (a.effective_to && new Date(a.effective_to).getTime() <= now.getTime()) return 'expired';
  if (new Date(a.effective_from).getTime() > now.getTime()) return 'not_started';
  return 'current';
}

export const OFFICE_LABELS: Record<string, string> = {
  DEAN: 'Dean',
  ASSOCIATE_DEAN: 'Associate dean',
  DEPARTMENT_CHAIR: 'Department chair',
  DEPUTY_DEPARTMENT_CHAIR: 'Deputy department chair',
};

export const officeLabel = (code: string): string => OFFICE_LABELS[code] ?? code;

export const STATUS_TEXT: Record<AppointmentStatus, string> = {
  current: 'Current office fact',
  ended: 'Ended: office actions are refused',
  expired: 'Expired: office actions are refused',
  not_started: 'Not started: office actions are refused until it starts',
};

/** Plain-language refusal for office-dependent actions (clients key on code, not status). */
export function officeRefusalMessage(error: unknown): string | null {
  switch (errorCode(error)) {
    case 'TERTIARY.OFFICE.NOT_HELD':
      return 'This action needs a current office appointment. The office has ended or expired, so the server refused it.';
    case 'TERTIARY.OFFICE.ASSIGNMENT_INVALID':
      return 'This staff member no longer has a valid assignment to this school.';
    case 'RELEASE_AUTHORITY_UNAVAILABLE':
    case 'RELEASE.OPERATION.DISABLED':
      return 'This feature is not turned on for your school.';
    default:
      return null;
  }
}
