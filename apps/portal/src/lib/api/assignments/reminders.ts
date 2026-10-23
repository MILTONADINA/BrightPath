import { backendApi } from '../backendApi';

/** Mirrors the persisted assignment_reminders.reminder_type values. */
export type AssignmentReminderType =
  'before_due' | 'after_due' | 'not_started' | 'in_progress' | 'custom';

export interface AssignmentReminderRule {
  id: string;
  assignment_id: string;
  reminder_type: AssignmentReminderType;
  days_offset: number;
  message_template?: string;
  is_enabled: boolean;
  created_at?: string;
  last_sent_at?: string | null;
}

/** Back-compat alias — single source of truth is AssignmentReminderRule. */
export type AssignmentReminder = AssignmentReminderRule;

/** Payload for creating a reminder rule; the server derives identity/timestamps. */
export type ReminderRuleCreate = Omit<
  AssignmentReminderRule,
  'id' | 'assignment_id' | 'created_at' | 'last_sent_at'
>;

export async function fetchAssignmentReminders(
  assignmentId: string
): Promise<AssignmentReminderRule[]> {
  const { data } = await backendApi.get<AssignmentReminderRule[]>(
    `/assignments/${assignmentId}/reminders`
  );
  return data;
}

export async function createAssignmentReminders(
  assignmentId: string,
  reminders: ReminderRuleCreate[]
): Promise<AssignmentReminderRule[]> {
  const { data } = await backendApi.post<AssignmentReminderRule[]>(
    `/assignments/${assignmentId}/reminders`,
    { reminders },
    { headers: { 'Idempotency-Key': `assignment-reminders:${crypto.randomUUID()}` } }
  );
  return data;
}

export async function updateAssignmentReminder(
  reminderId: string,
  updates: Partial<AssignmentReminderRule>
): Promise<AssignmentReminderRule> {
  const { data } = await backendApi.patch<AssignmentReminderRule>(
    `/assignments/reminders/${reminderId}`,
    updates
  );
  return data;
}

export async function deleteAssignmentReminder(reminderId: string): Promise<void> {
  await backendApi.delete(`/assignments/reminders/${reminderId}`);
}
