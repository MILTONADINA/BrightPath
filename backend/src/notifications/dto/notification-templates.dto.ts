import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsIn,
  MaxLength,
} from 'class-validator';

// Delivery channels the notification-delivery service knows how to route
// (email/sms branch on these; everything else falls through to push/in_app).
const NOTIFICATION_CHANNELS = ['email', 'sms', 'push', 'in_app'] as const;

/** Body for POST /notifications/templates — upsert a notification template. */
export class UpsertNotificationTemplateDto {
  @ApiProperty({ description: 'Template name (unique per tenant)' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    description: 'Delivery channel',
    enum: NOTIFICATION_CHANNELS,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsIn(NOTIFICATION_CHANNELS)
  channel!: string;

  @ApiPropertyOptional({ description: 'Subject line (email/push)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty({ description: 'Template body' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;
}

/** Body for POST /notifications/test — send a test notification to self. */
export class SendTestNotificationDto {
  @ApiProperty({
    description: 'Channel to test',
    enum: NOTIFICATION_CHANNELS,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @IsIn(NOTIFICATION_CHANNELS)
  channel!: string;

  @ApiPropertyOptional({ description: 'Subject line for the test' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  subject?: string;

  @ApiProperty({ description: 'Body of the test message' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(10000)
  body!: string;
}
