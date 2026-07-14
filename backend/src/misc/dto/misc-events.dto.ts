import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class EventAttendeeItemDto {
  @ApiPropertyOptional({
    description: 'User id of the attendee',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  user_id?: string;

  @ApiProperty({ description: 'Attendee type', example: 'staff' })
  @IsString()
  @MaxLength(50)
  attendee_type!: string;

  @ApiPropertyOptional({
    description: 'RSVP response status',
    example: 'pending',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  response_status?: string;

  @ApiPropertyOptional({ description: 'Whether the attendee attended' })
  @IsOptional()
  @IsBoolean()
  attended?: boolean;
}

export class AddEventAttendeesDto {
  // R14-04: each element fans out one concurrent event_attendees.create() via
  // Promise.all, so an unbounded array would fire N concurrent INSERTs against
  // the pool. Bound 1..100, mirroring TransferAssetsDto.transfers (F-020).
  @ApiProperty({
    description: 'Attendees to add to the event (1..100)',
    type: [EventAttendeeItemDto],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100, { message: 'attendees cannot exceed 100 items' })
  @ValidateNested({ each: true })
  @Type(() => EventAttendeeItemDto)
  attendees!: EventAttendeeItemDto[];
}

export class UpdateEventAttendeeDto {
  @ApiPropertyOptional({ description: 'Mark attendee as attended' })
  @IsOptional()
  @IsBoolean()
  attended?: boolean;

  @ApiPropertyOptional({ description: 'Updated RSVP response status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  response_status?: string;
}

/** RSVP statuses the portal (events.ts EventAttendee.rsvp_status) can send. */
export const RSVP_STATUSES = [
  'going',
  'not_going',
  'maybe',
  'pending',
] as const;
export type RsvpStatus = (typeof RSVP_STATUSES)[number];

export class RsvpEventDto {
  @ApiProperty({
    description: "The caller's RSVP response for the event",
    enum: RSVP_STATUSES,
    example: 'going',
  })
  @IsEnum(RSVP_STATUSES, {
    message: `status must be one of: ${RSVP_STATUSES.join(', ')}`,
  })
  status!: RsvpStatus;
}

export class CreateEventReminderDto {
  @ApiProperty({
    description: 'When to fire the reminder',
    example: '2026-04-10T08:00:00Z',
  })
  @IsDateString()
  remindAt!: string;

  @ApiProperty({
    description: 'Delivery channel',
    enum: ['email', 'sms', 'push'],
  })
  @IsEnum(['email', 'sms', 'push'])
  channel!: 'email' | 'sms' | 'push';
}
