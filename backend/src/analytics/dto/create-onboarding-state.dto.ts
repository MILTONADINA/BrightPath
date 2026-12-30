import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsNumber,
  IsObject,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ArrayMaxSize,
} from 'class-validator';

export class CreateOnboardingStateDto {
  @ApiProperty({ description: 'User persona (e.g. admin, teacher, parent)' })
  @IsString()
  @MaxLength(100)
  persona!: string;

  @ApiProperty({ description: 'Current step index', minimum: 0 })
  @IsNumber()
  @Min(0)
  current_step!: number;

  @ApiProperty({ description: 'Total number of steps', minimum: 1 })
  @IsNumber()
  @Min(1)
  total_steps!: number;

  @ApiProperty({
    description: 'Indices of completed steps',
    type: [Number],
    maxItems: 100,
  })
  @IsArray()
  @IsNumber({}, { each: true })
  @ArrayMaxSize(100)
  completed_steps!: number[];

  @ApiProperty({
    description: 'Indices of skipped steps',
    type: [Number],
    maxItems: 100,
  })
  @IsArray()
  @IsNumber({}, { each: true })
  @ArrayMaxSize(100)
  skipped_steps!: number[];

  @ApiProperty({
    description: 'Correlation ID for tracking (UUID; stored in a uuid column)',
    format: 'uuid',
  })
  @IsUUID()
  correlation_id!: string;

  @ApiProperty({ description: 'Additional metadata' })
  @IsObject()
  metadata!: Record<string, unknown>;
}
