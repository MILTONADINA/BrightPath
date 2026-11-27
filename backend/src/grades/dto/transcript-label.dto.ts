import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

/** FR-014 / US-90.8: one result and the state the transcript must label it with. */
export class TranscriptLabelResultDto {
  @ApiProperty({ maxLength: 40 })
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  course_code!: string;

  @ApiProperty({ enum: ['released', 'pending', 'appealed', 'omitted'] })
  @IsIn(['released', 'pending', 'appealed', 'omitted'])
  state!: 'released' | 'pending' | 'appealed' | 'omitted';
}

/**
 * FR-014 / US-90.8: scope and authenticity are independent. The route records a
 * label set; it never accepts an issuance reference (FR-015 is not built), so an
 * official authenticity label is refused by the service.
 */
export class RecordTranscriptLabelDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Client idempotency key. A retry with the same key returns the same label record.',
  })
  @IsUUID('4')
  intent_id!: string;

  @ApiProperty({ enum: ['interim', 'final'] })
  @IsIn(['interim', 'final'])
  scope!: 'interim' | 'final';

  @ApiProperty({ enum: ['official', 'unofficial'] })
  @IsIn(['official', 'unofficial'])
  authenticity!: 'official' | 'unofficial';

  @ApiProperty({
    type: String,
    format: 'date-time',
    required: false,
    nullable: true,
    description: 'Exact as-of boundary; required for an interim transcript',
  })
  @IsOptional()
  @IsDateString()
  as_of?: string | null;

  @ApiProperty({
    description:
      'Whether the issuer completeness rule is satisfied. Required true for final.',
  })
  @IsBoolean()
  completeness_rule_satisfied!: boolean;

  @ApiProperty({ type: [TranscriptLabelResultDto] })
  @ValidateNested({ each: true })
  @Type(() => TranscriptLabelResultDto)
  @ArrayMaxSize(500)
  results!: TranscriptLabelResultDto[];
}
