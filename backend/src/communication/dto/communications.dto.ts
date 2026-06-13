import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

/** Compose a new communication draft. */
export class CreateDraftDto {
  @ApiProperty({ example: 'email' })
  @IsString()
  @MaxLength(50)
  type!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty()
  @IsString()
  @MaxLength(20000)
  body!: string;
}

export enum RecipientType {
  STUDENT = 'student',
  PARENT = 'parent',
  STAFF = 'staff',
}

export class RecipientItemDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  recipient_id!: string;

  @ApiProperty({ enum: RecipientType })
  @IsEnum(RecipientType)
  recipient_type!: RecipientType;
}

/** Attach recipients to a draft. */
export class AddRecipientsDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  communicationId!: string;

  // Documented bulk-op cap is 100 rows; the messages module
  // (conversation-crud.dto.ts) already enforces this. Without it one request
  // fans an unbounded array into communication_recipients.createMany.
  @ApiProperty({ type: [RecipientItemDto], maxItems: 100 })
  @IsArray()
  @ArrayMaxSize(100, { message: 'recipients cannot exceed 100 per request' })
  @ValidateNested({ each: true })
  @Type(() => RecipientItemDto)
  recipients!: RecipientItemDto[];
}

/**
 * Server-side email relay (portal F-036: client secrets removed, sends routed
 * through the backend). Validated + tenant-scoped; relayed via EmailService,
 * which is fail-closed when RESEND_API_KEY is missing.
 */
export class SendEmailDto {
  @ApiProperty({ format: 'email', description: 'Primary recipient' })
  @IsEmail()
  to!: string;

  @ApiProperty({ description: 'Email subject' })
  @IsString()
  @MaxLength(500)
  subject!: string;

  @ApiProperty({ description: 'HTML body' })
  @IsString()
  @MaxLength(100000)
  htmlContent!: string;

  @ApiPropertyOptional({ description: 'Plain-text body' })
  @IsOptional()
  @IsString()
  @MaxLength(100000)
  textContent?: string;

  @ApiPropertyOptional({ type: [String], format: 'email', maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsEmail({}, { each: true })
  cc?: string[];

  @ApiPropertyOptional({ type: [String], format: 'email', maxItems: 50 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsEmail({}, { each: true })
  bcc?: string[];

  @ApiPropertyOptional({ format: 'email', description: 'Reply-To address' })
  @IsOptional()
  @IsEmail()
  replyTo?: string;
}
