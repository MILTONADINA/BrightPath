import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsDateString, MaxLength } from 'class-validator';

/** Body for POST /counseling/sessions/:id/complete. */
export class CompleteSessionDto {
  @ApiPropertyOptional({ description: 'Post-session summary.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  summary?: string;

  @ApiPropertyOptional({ description: 'Counselor recommendations.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  recommendations?: string;
}

/** Body for POST /counseling/sessions/:id/cancel. */
export class CancelSessionDto {
  @ApiPropertyOptional({ description: 'Reason for cancellation (audit only).' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

/** Body for POST /counseling/sessions/:id/follow-up. */
export class FollowUpDto {
  @ApiProperty({
    description: 'Follow-up date (YYYY-MM-DD or ISO).',
    example: '2026-06-18',
  })
  @IsDateString()
  followUpDate!: string;
}
