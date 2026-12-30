import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { MESSAGE_AUDIENCE_MAX_ATTACHMENTS } from '../record-boundaries-messages.constants';

/**
 * Send DTOs of the feature 31 message audience boundary. The global
 * ValidationPipe runs with whitelist + forbidNonWhitelisted, so a caller-supplied
 * recipient list, parent list, recipient role, priority or emergency flag is
 * rejected with 400 before the service runs (FR-025, BP-BLUEPRINT-0282-*): no
 * field here can name or widen a recipient.
 */
abstract class RecordBoundariesMessageSendBaseDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client intent id. A retry with the same intent and body resumes the same accepted message; a different body is refused.',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minLength: 1, maxLength: 5000 })
  @IsString()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @MinLength(1)
  @MaxLength(5000)
  body!: string;

  @ApiPropertyOptional({
    type: [String],
    format: 'uuid',
    maxItems: MESSAGE_AUDIENCE_MAX_ATTACHMENTS,
    description:
      'Ids of accepted (confirmed) chat-attachment file objects; URLs are not accepted',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(MESSAGE_AUDIENCE_MAX_ATTACHMENTS)
  @IsUUID('all', { each: true })
  attachment_file_ids?: string[];
}

export class RecordBoundariesMessageClassSendDto extends RecordBoundariesMessageSendBaseDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'The class. Its audience is derived by the server from current enrolment and guardian relationships.',
  })
  @IsUUID()
  class_id!: string;
}

export class RecordBoundariesMessageDirectSendDto extends RecordBoundariesMessageSendBaseDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'The school leaf the relationship belongs to (verified server-side)',
  })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The other party. Accepted only when a current school relationship links the two parties.',
  })
  @IsUUID()
  recipient_user_id!: string;
}

export class RecordBoundariesMessageGroupSendDto extends RecordBoundariesMessageSendBaseDto {
  @ApiProperty({ format: 'uuid', description: 'The explicitly managed group' })
  @IsUUID()
  group_id!: string;
}
