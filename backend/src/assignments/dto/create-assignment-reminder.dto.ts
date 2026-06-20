import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

/**
 * Allowed reminder_type values — the union of every value the portal can send.
 * `extended.ts` declares before_due | after_due | custom; the reminder hook's
 * default rules + the config page labels add not_started | in_progress. The DB
 * column (assignment_reminders.reminder_type) is a free String, so the DTO is
 * the canonical allow-list. Keep snake_case to match the portal contract.
 */
export const ASSIGNMENT_REMINDER_TYPES = [
  'before_due',
  'after_due',
  'not_started',
  'in_progress',
  'custom',
] as const;

/**
 * One reminder rule in the POST /assignments/:id/reminders body.
 *
 * Field names mirror the portal payload (extended.ts → snake_case) so the
 * dialog↔DTO contract stays intact. tenant_id and assignment_id are derived
 * server-side (JWT + path param), never accepted from the client body.
 */
export class CreateAssignmentReminderDto {
  @ApiProperty({ enum: ASSIGNMENT_REMINDER_TYPES })
  @IsIn(ASSIGNMENT_REMINDER_TYPES)
  reminder_type!: (typeof ASSIGNMENT_REMINDER_TYPES)[number];

  @ApiProperty({ description: 'Days relative to the due date (signed).' })
  @IsInt()
  @Min(-365)
  @Max(365)
  days_offset!: number;

  @ApiPropertyOptional({ description: 'Notification body template.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message_template?: string;

  @ApiPropertyOptional({
    description: 'Whether the rule fires.',
    default: true,
  })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}

/**
 * Wrapper for the POST body: the portal sends `{ reminders: [...] }`.
 */
export class CreateAssignmentRemindersDto {
  @ApiProperty({ type: [CreateAssignmentReminderDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => CreateAssignmentReminderDto)
  reminders!: CreateAssignmentReminderDto[];
}

/**
 * Partial body for PATCH /assignments/reminders/:reminderId. Every field is
 * optional; tenant/assignment ownership is asserted server-side before write.
 */
export class UpdateAssignmentReminderDto {
  @ApiPropertyOptional({ enum: ASSIGNMENT_REMINDER_TYPES })
  @IsOptional()
  @IsIn(ASSIGNMENT_REMINDER_TYPES)
  reminder_type?: (typeof ASSIGNMENT_REMINDER_TYPES)[number];

  @ApiPropertyOptional({
    description: 'Days relative to the due date (signed).',
  })
  @IsOptional()
  @IsInt()
  @Min(-365)
  @Max(365)
  days_offset?: number;

  @ApiPropertyOptional({ description: 'Notification body template.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message_template?: string;

  @ApiPropertyOptional({ description: 'Whether the rule fires.' })
  @IsOptional()
  @IsBoolean()
  is_enabled?: boolean;
}
