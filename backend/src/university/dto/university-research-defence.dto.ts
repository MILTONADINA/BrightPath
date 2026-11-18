import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { DEFENCE_ATTENDANCE } from '../research-examination.helper';

/** Body for POST /university/research/:id/defences (FR-014 / US-77.7). */
export class RecordDefenceDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The school-local defence interval being recorded against',
    format: 'uuid',
  })
  @IsUUID()
  defence_interval_id!: string;

  @ApiProperty({
    enum: DEFENCE_ATTENDANCE,
    description: 'Actual attendance, recorded separately from the schedule',
  })
  @IsIn(DEFENCE_ATTENDANCE as readonly string[])
  attendance!: (typeof DEFENCE_ATTENDANCE)[number];

  @ApiProperty({
    description: "Accommodation text, or the literal 'none'",
    maxLength: 500,
  })
  @IsString()
  @MaxLength(500)
  accommodation!: string;

  @ApiProperty({
    description: 'Programme decision vocabulary version bound to the defence',
    maxLength: 64,
  })
  @IsString()
  @MaxLength(64)
  vocabulary_version!: string;
}

/** Body for POST /university/research/:id/decisions (FR-014 / US-77.7). */
export class IssueDecisionDto {
  @ApiProperty({ description: 'Idempotency key', format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'The defence record the decision is issued on',
    format: 'uuid',
  })
  @IsUUID()
  defence_record_id!: string;

  @ApiProperty({
    description: 'Decision label; must be in the bound vocabulary version',
    maxLength: 120,
  })
  @IsString()
  @MaxLength(120)
  label!: string;

  @ApiProperty({
    description: 'Reasons for the decision (at least one)',
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(1000, { each: true })
  reasons!: string[];
}
