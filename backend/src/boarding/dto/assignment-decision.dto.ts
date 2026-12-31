import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/** A2/A3: one append-only decision; an intent is retained across online retries. */
export class AssignmentDecisionDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Retain the same intent UUID across online retries',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: ['ISSUE', 'CORRECT', 'REVOKE'] })
  @IsIn(['ISSUE', 'CORRECT', 'REVOKE'])
  action!: 'ISSUE' | 'CORRECT' | 'REVOKE';

  @ApiPropertyOptional({ type: String, format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  prior_id?: string | null;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    maxLength: 500,
    description: 'Reference only; never clinical content',
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  evidence_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  evidence_provenance!: string;

  @ApiProperty({
    description: 'ISO calendar day or instant with an explicit timezone',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}(?:T.*(?:Z|[+-]\d{2}:\d{2}))?$/)
  effective_from!: string;

  @ApiPropertyOptional({ nullable: true, type: String })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}(?:T.*(?:Z|[+-]\d{2}:\d{2}))?$/)
  effective_to?: string | null;
}

export class DutyAssignmentListQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit = 25;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Last id from the previous page; LIVE_KEYSET, not a snapshot',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class WelfareAssignmentDecisionDto extends AssignmentDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  dormitory_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_user_id!: string;

  @ApiProperty({ enum: ['WELFARE_READ', 'WELFARE_WRITE'] })
  @IsIn(['WELFARE_READ', 'WELFARE_WRITE'])
  capability!: string;
}

export class PlacementAssignmentDecisionDto extends AssignmentDecisionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  dormitory_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  staff_user_id!: string;

  @ApiProperty({ enum: ['BOARDING_PLACE', 'BOARDING_OCCUPANCY'] })
  @IsIn(['BOARDING_PLACE', 'BOARDING_OCCUPANCY'])
  capability!: string;
}
