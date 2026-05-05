import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsObject,
  IsOptional,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TrackOnboardingEventDto {
  @ApiProperty({
    description: 'Type of onboarding event',
    maxLength: 100,
    example: 'step_completed',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  eventType!: string;

  @ApiProperty({
    description: 'Name of the onboarding step',
    maxLength: 100,
    example: 'school_info',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  stepName!: string;

  @ApiPropertyOptional({
    description: 'Additional metadata for the event',
    example: { duration_ms: 3200 },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
