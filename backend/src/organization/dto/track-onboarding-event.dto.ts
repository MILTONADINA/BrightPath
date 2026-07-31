import {
  IsString,
  IsNotEmpty,
  IsDateString,
  MaxLength,
  IsObject,
  IsOptional,
  IsIn,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const ONBOARDING_EVENT_TYPES = [
  'step_started',
  'step_completed',
  'step_abandoned',
  'onboarding_completed',
] as const;

export type OnboardingEventType = (typeof ONBOARDING_EVENT_TYPES)[number];

export class TrackOnboardingEventDto {
  @ApiProperty({
    description: 'Type of onboarding event',
    maxLength: 100,
    example: 'step_completed',
    enum: ONBOARDING_EVENT_TYPES,
  })
  @IsString()
  @IsNotEmpty()
  @IsIn(ONBOARDING_EVENT_TYPES)
  @MaxLength(100)
  eventType!: OnboardingEventType;

  // Optional: 'onboarding_completed' events carry no step name.
  @ApiPropertyOptional({
    description: 'Name of the onboarding step',
    maxLength: 100,
    example: 'school_info',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  stepName?: string;

  // The client sends these ISO timestamps; declared so the whitelist pipe
  // keeps them instead of 400ing the whole request as non-whitelisted.
  @ApiPropertyOptional({ description: 'When the step started (ISO)' })
  @IsOptional()
  @IsDateString()
  startedAt?: string;

  @ApiPropertyOptional({ description: 'When the step completed (ISO)' })
  @IsOptional()
  @IsDateString()
  completedAt?: string;

  @ApiPropertyOptional({
    description: 'Additional metadata for the event',
    example: { duration_ms: 3200 },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
