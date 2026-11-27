import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Query params for GET /notifications/sent. The portal passes the caller's own
 * id as `senderId`; tenant isolation is enforced from the JWT, never this param.
 */
export class SentNotificationsQueryDto {
  @ApiPropertyOptional({
    description: 'Sender id supplied by the portal (caller id)',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  senderId?: string;
}
