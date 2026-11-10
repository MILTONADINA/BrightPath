import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn, IsInt, IsUUID, Max, Min } from 'class-validator';
import { DUE_WORK_KINDS, type DueWorkKind } from '../research-reminders.helper';

/** Body for POST /university/research/reminder-rules (programme-approved cadence). */
export class CreateReminderRuleDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Programme the rule governs', format: 'uuid' })
  @IsUUID()
  programme_id!: string;

  @ApiProperty({ description: 'Policy-defined due work', enum: DUE_WORK_KINDS })
  @IsIn(DUE_WORK_KINDS as readonly string[])
  due_work!: DueWorkKind;

  @ApiProperty({
    description:
      'Days before the due date the reminder is sent, set by the programme',
    minimum: 0,
    maximum: 366,
  })
  @IsInt()
  @Min(0)
  @Max(366)
  lead_days!: number;
}

/** Body for POST /university/research/reminder-consents (recipient consent ledger). */
export class RecordReminderConsentDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'School (ADR-006 leaf) the recipient belongs to',
    format: 'uuid',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    description: 'Recipient user who gives or withdraws consent',
    format: 'uuid',
  })
  @IsUUID()
  recipient_user_id!: string;

  @ApiProperty({
    description: 'Purpose the consent covers',
    enum: ['reminder', 'other'],
  })
  @IsIn(['reminder', 'other'])
  purpose!: 'reminder' | 'other';

  @ApiProperty({ description: 'true grants consent; false withdraws it' })
  @IsBoolean()
  active!: boolean;
}

/** Body for POST /university/research/:id/reminders (supervisor dispatch). */
export class CreateReminderDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Due work the reminder is for',
    enum: DUE_WORK_KINDS,
  })
  @IsIn(DUE_WORK_KINDS as readonly string[])
  due_work!: DueWorkKind;

  @ApiProperty({ description: 'Consented recipient user', format: 'uuid' })
  @IsUUID()
  recipient_user_id!: string;
}
