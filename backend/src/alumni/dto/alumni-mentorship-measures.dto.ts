import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MENTORSHIP_MEASURE_KINDS } from '../../common/graph-alumni-directory-mentorship-policy-helper';
import type { MentorshipMeasureKind } from '../../common/graph-alumni-directory-mentorship-policy-helper';

/** Approve a mentorship event inventory (FR-007): purpose, denominator, nonresponse, retention. */
export class AlumniMentorshipInventoryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  purpose!: string;

  @ApiProperty({ enum: MENTORSHIP_MEASURE_KINDS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MENTORSHIP_MEASURE_KINDS.length)
  @ArrayUnique()
  @IsIn(MENTORSHIP_MEASURE_KINDS, { each: true })
  measure_kinds!: MentorshipMeasureKind[];

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  denominator_rule!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  nonresponse_rule!: string;

  @ApiProperty({ maxLength: 300 })
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  retention_rule!: string;

  @ApiProperty()
  @IsDateString()
  effective_from!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  effective_to?: string;
}

/** Kill switch on an inventory (stops collection and projection). */
export class AlumniMentorshipInventoryKillDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

/** Record one observation under the current inventory (no free text). */
export class AlumniMentorshipMeasureDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  relationship_id!: string;

  @ApiProperty({ enum: MENTORSHIP_MEASURE_KINDS })
  @IsIn(MENTORSHIP_MEASURE_KINDS)
  kind!: MentorshipMeasureKind;

  @ApiProperty({
    description: 'Whether the event was observed (false = nonresponse)',
  })
  @IsBoolean()
  observed!: boolean;

  @ApiProperty()
  @IsDateString()
  occurred_at!: string;
}
