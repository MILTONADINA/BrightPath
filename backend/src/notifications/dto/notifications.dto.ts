import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsArray,
  IsObject,
  MaxLength,
  ArrayMaxSize,
  ValidateNested,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

// Query DTO for listing notifications.
// Extends PaginationQueryDto so page/limit/after/before/sort are whitelisted on
// the SAME DTO. The handler must bind a single @Query() — two @Query() DTOs with
// forbidNonWhitelisted make each reject the other's params (e.g. PaginationQueryDto
// rejected `unreadOnly` → 400, killing the unread-only filter).
export class NotificationsQueryDto extends PaginationQueryDto {
  // limit/page/sort are inherited from PaginationQueryDto (cap @Max(100)) — like
  // every sibling query DTO; re-declaring limit would shadow the base field.
  @ApiPropertyOptional({
    description: 'Filter to unread only',
    example: 'true',
    maxLength: 5,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  unreadOnly?: string;
}

// Single notification in a bulk batch
export class BulkNotificationItemDto {
  @ApiProperty({ description: 'Tenant ID', format: 'uuid' })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({ description: 'Recipient user ID', format: 'uuid' })
  @IsUUID()
  user_id!: string;

  @ApiProperty({
    description: 'Notification title',
    example: 'New grade posted',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiProperty({ description: 'Notification message body' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  message!: string;

  @ApiPropertyOptional({
    description: 'Notification type',
    enum: ['info', 'warning', 'error', 'success'],
    default: 'info',
  })
  @IsOptional()
  @IsEnum(['info', 'warning', 'error', 'success'])
  type?: 'info' | 'warning' | 'error' | 'success';

  @ApiPropertyOptional({
    description: 'Additional metadata (e.g., link, entity_id)',
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

// Wrapper for bulk notifications
export class CreateBulkNotificationsDto {
  // One delivery promise is allocated per element (Promise.allSettled in
  // notification-triggers.service.ts); bound the batch to the documented
  // 100-row bulk-op cap so a single request cannot allocate an enormous fan-out.
  @ApiProperty({
    description: 'Array of notifications to send',
    type: [BulkNotificationItemDto],
    maxItems: 100,
  })
  @IsArray()
  @ArrayMaxSize(100, { message: 'notifications cannot exceed 100 per request' })
  @ValidateNested({ each: true })
  @Type(() => BulkNotificationItemDto)
  notifications!: BulkNotificationItemDto[];
}

// DTO for creating a single notification (portal email/whatsapp fan-out loop).
export class CreateNotificationDto {
  @ApiProperty({ description: 'Recipient user ID', format: 'uuid' })
  @IsUUID()
  user_id!: string;

  @ApiPropertyOptional({ description: 'Notification title/subject' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiProperty({ description: 'Notification message body' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  message!: string;

  @ApiPropertyOptional({
    description:
      'Channel/type label from the sender (e.g. email, whatsapp, sms, push). ' +
      'Mapped to a delivery channel; severity is recorded as info.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Additional metadata (portal alias)' })
  @IsOptional()
  @IsObject()
  data?: Record<string, unknown>;
}

// DTO for grade release fan-out notification
export class NotifyGradeReleaseDto {
  @ApiProperty({ description: 'Assessment ID', format: 'uuid' })
  @IsUUID()
  assessmentId!: string;

  // R67: bound the client-supplied labels — they are interpolated into the push
  // body, so an unbounded string is an oversized-payload / abuse vector.
  @ApiProperty({ description: 'Assessment name', example: 'Mid-Term Exam' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  assessmentName!: string;

  @ApiProperty({ description: 'Course/subject name', example: 'Mathematics' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  courseName!: string;

  @ApiProperty({ description: 'Class name', example: 'Form 3A' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  className!: string;
}
