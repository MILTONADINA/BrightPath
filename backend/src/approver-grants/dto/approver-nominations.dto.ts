import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { APPROVER_FAMILIES, type ApproverFamily } from '../approver-families';

/** An instant must say its time zone: a bare local time is a guess. */
const ZONED = /(Z|[+-]\d{2}:\d{2})$/;
export const NOMINATION_STATES = [
  'SCHEDULED',
  'ACTIVE',
  'ENDED',
  'WITHDRAWN',
  'NOT_ACTIVE',
] as const;
export type NominationState = (typeof NOMINATION_STATES)[number];

export class NameApproverDto {
  @ApiProperty({ format: 'uuid', description: 'Applied once per school' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: APPROVER_FAMILIES })
  @IsIn(APPROVER_FAMILIES)
  family!: ApproverFamily;

  @ApiProperty({ format: 'uuid', description: 'Never the caller' })
  @IsUUID()
  person_id!: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Omit to start now, by the database clock',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(ZONED)
  @MaxLength(40)
  effective_from?: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  @Matches(ZONED)
  @MaxLength(40)
  effective_to!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The nomination of the same person this one corrects',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class WithdrawApproverDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: APPROVER_FAMILIES })
  @IsIn(APPROVER_FAMILIES)
  family!: ApproverFamily;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class ApproverNominationsQueryDto {
  @ApiPropertyOptional({ enum: APPROVER_FAMILIES })
  @IsOptional()
  @IsIn(APPROVER_FAMILIES)
  family?: ApproverFamily;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'next_cursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ApproverNominationDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ type: String })
  family!: string;

  @ApiProperty({ format: 'uuid' })
  person_id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: "The named person's display name in this tenant",
  })
  person_name!: string | null;

  @ApiProperty({ format: 'uuid' })
  named_by!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  effective_from!: Date;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  effective_to!: Date | null;

  @ApiProperty({
    enum: NOMINATION_STATES,
    description:
      'NOT_ACTIVE: not ended or withdrawn, but the person is not now an active member of the school, so it counts for nothing until they are',
  })
  state!: NominationState;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  withdrawn_at!: Date | null;

  @ApiProperty({ type: String, nullable: true })
  withdrawal_reason!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;
}

export class ApproverNominationPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({
    enum: APPROVER_FAMILIES,
    isArray: true,
    description: 'Every family a school can name an approver for',
  })
  families!: ApproverFamily[];

  @ApiProperty({ type: () => [ApproverNominationDto], maxItems: 100 })
  items!: ApproverNominationDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
