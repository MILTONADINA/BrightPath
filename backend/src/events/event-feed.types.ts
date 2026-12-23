import type { Prisma } from '@prisma/client';

export const EVENT_TYPES = [
  'new_notification',
  'new_message',
  'attendance_update',
  'grade_posted',
  'read_receipt_updated',
] as const;

export type EventType = (typeof EVENT_TYPES)[number];

export type EventFeedRow = Pick<
  Prisma.realtime_eventsGetPayload<Record<string, never>>,
  | 'cursor'
  | 'id'
  | 'tenant_id'
  | 'organization_id'
  | 'user_id'
  | 'event_type'
  | 'entity_type'
  | 'entity_id'
  | 'payload'
  | 'created_at'
>;

export interface EventFeedPrincipal {
  tenantId: string;
  userId: string;
  /** True when the subject is acting as another user. */
  impersonated?: boolean;
}

/** A principal as the feed's queries scope it. */
export interface EventFeedReader extends EventFeedPrincipal {
  /**
   * FR-007: set by the server when a teacher grant, not a role label, admits
   * the feed; the granted schools.
   */
  teacherSchools?: readonly string[];
}
