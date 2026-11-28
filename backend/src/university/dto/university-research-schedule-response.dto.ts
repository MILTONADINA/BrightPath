import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the university research calendar, progress and reminder
 * routes (INV-CONTRACT-023). These services return the stored Prisma row
 * unchanged (no `select`, no mapper), so each class lists every scalar column
 * of its model in `backend/prisma/schema.prisma`. Timestamptz and `@db.Date`
 * columns are JS `Date`s, so both serialize through `toISOString()` as an ISO
 * date-time. The per-controller `*.response-shape.spec.ts` proves each set.
 */

/** `research_school_time_policies` row (`UniversityResearchTimePolicyService.recordPolicy`). */
export class UniversityResearchSchoolTimePolicyView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, description: 'IANA timezone' })
  timezone!: string;
  @ApiProperty({ type: String }) timezone_rule_version!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
}

/** `research_calendar_intervals` row (`UniversityResearchCalendarService.recordInterval`). */
export class UniversityResearchCalendarIntervalView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String }) kind!: string;
  @ApiProperty({ type: String, format: 'date-time' }) starts_at!: string;
  @ApiProperty({ type: String, format: 'date-time' }) ends_at!: string;
  @ApiProperty({ type: String }) timezone!: string;
  @ApiProperty({ type: String }) timezone_rule_version!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'School-local start day (`@db.Date`, sent as UTC midnight)',
  })
  start_day!: string;

  @ApiProperty({
    type: String,
    format: 'date-time',
    description: 'School-local end day (`@db.Date`, sent as UTC midnight)',
  })
  end_day!: string;

  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
}

/** `UniversityResearchCalendarService.deadlineState`. */
export class UniversityResearchDeadlineStateView {
  @ApiProperty({ type: String, format: 'uuid' }) interval_id!: string;
  @ApiProperty({ type: String, format: 'date' }) deadline_day!: string;

  @ApiProperty({
    type: String,
    enum: ['before_deadline', 'on_deadline_day', 'after_deadline'],
    nullable: true,
    description: 'Null when the school timezone cannot be resolved',
  })
  state!: string | null;

  @ApiProperty({ type: Boolean }) rule_review_required!: boolean;
}

/** `research_progress_rules` row (`UniversityResearchProgressRuleService.createRule`). */
export class UniversityResearchProgressRuleView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) programme_id!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: 'integer' }) frequency_days!: number;
  @ApiProperty({ type: [String] }) minimum_audience!: string[];
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `research_progress_records` row (`UniversityResearchProgressService.createCheckIn`). */
export class UniversityResearchProgressRecordView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) rule_id!: string;
  @ApiProperty({ type: 'integer' }) rule_version!: number;
  @ApiProperty({ type: 'integer' }) frequency_days!: number;
  @ApiProperty({ type: [String] }) audience!: string[];
  @ApiProperty({ type: String }) summary!: string;
  @ApiProperty({ type: String, format: 'date-time' }) next_due_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
}

/** `research_reminder_rules` row (`UniversityResearchReminderRuleService.createRule`). */
export class UniversityResearchReminderRuleView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) programme_id!: string;
  @ApiProperty({ type: String }) due_work!: string;
  @ApiProperty({ type: 'integer' }) version!: number;
  @ApiProperty({ type: 'integer' }) lead_days!: number;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}

/** `research_reminder_consents` row (`UniversityResearchReminderRuleService.recordConsent`). */
export class UniversityResearchReminderConsentView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) recipient_user_id!: string;
  @ApiProperty({ type: String }) purpose!: string;
  @ApiProperty({ type: Boolean }) active!: boolean;
  @ApiProperty({ type: String, format: 'uuid' }) recorded_by!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'date-time' }) recorded_at!: string;
}

/** `research_reminders` row (`UniversityResearchReminderService.dispatch`). */
export class UniversityResearchReminderView {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) tenant_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) organization_id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) project_id!: string;
  @ApiProperty({ type: String }) due_work!: string;
  @ApiProperty({ type: String, format: 'uuid' }) rule_id!: string;
  @ApiProperty({ type: 'integer' }) rule_version!: number;
  @ApiProperty({ type: String, format: 'uuid' }) recipient_user_id!: string;
  @ApiProperty({ type: String }) delivery_state!: string;
  @ApiProperty({ type: String, format: 'uuid' }) intent_id!: string;
  @ApiProperty({ type: String }) intent_digest!: string;
  @ApiProperty({ type: String, format: 'uuid' }) created_by!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: string;
}
