import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

/** The closed roll-call vocabulary (O-06-1). NOT_SEEN is an observation, never a label. */
export const ROLL_CALL_STATUSES = [
  'UNMARKED',
  'PRESENT_OBSERVED',
  'NOT_SEEN',
] as const;
export type RollCallStatus = (typeof ROLL_CALL_STATUSES)[number];

export class OpenRollCallDto {
  @ApiProperty({ description: 'Dormitory to roll', format: 'uuid' })
  @IsUUID()
  dormitory_id!: string;

  @ApiProperty({ description: 'Roll date (YYYY-MM-DD)', format: 'date' })
  @IsDateString()
  roll_date!: string;
}

export class RollCallEntryDto {
  @ApiProperty({ description: 'Learner on the roster', format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({ enum: ROLL_CALL_STATUSES })
  @IsIn(ROLL_CALL_STATUSES)
  status!: RollCallStatus;
}

export class SubmitRollCallDto {
  @ApiProperty({
    maximum: 2147483647,
    description: 'Roll version the submitter based the marks on',
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ type: [RollCallEntryDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => RollCallEntryDto)
  entries!: RollCallEntryDto[];

  @ApiProperty({
    description: 'Client-generated idempotency key for this submission',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;
}
