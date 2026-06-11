import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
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
  @ApiProperty({
    description: 'Attendees to add to the event',
    type: [EventAttendeeItemDto],
  })
  @IsArray()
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
