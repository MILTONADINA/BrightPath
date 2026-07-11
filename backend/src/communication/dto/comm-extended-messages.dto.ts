import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUUID,
  MaxLength,
} from 'class-validator';

/**
 * The only audiences the broadcast endpoint accepts. Constraining recipientType
 * to these compound labels stops a caller passing a singular role (e.g. 'parent')
 * that fans out to the same whole cohort as 'all_parents' but slips past the
 * admin-only / mass-approval gates keyed on the compound labels.
 */
export const BROADCAST_AUDIENCES = [
  'all',
  'all_parents',
  'all_staff',
  'all_teachers',
  'all_students',
] as const;

/** Body for POST /communication/messages/broadcast. */
export class BroadcastMessageDto {
  @ApiPropertyOptional({ description: 'Subject line (advisory)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty({ description: 'Message body' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;

  @ApiPropertyOptional({ description: 'Priority label (advisory)' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  priority?: string;

  @ApiProperty({
    description: 'Audience',
    enum: BROADCAST_AUDIENCES,
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(BROADCAST_AUDIENCES)
  recipientType!: string;
}

/** Body for POST /communication/messages/parent-to-school. */
export class ParentToSchoolMessageDto {
  @ApiProperty({ description: 'Student the message concerns', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Message body to the school' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;
}
