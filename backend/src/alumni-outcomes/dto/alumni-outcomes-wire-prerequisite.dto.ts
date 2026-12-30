import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { AlumniOutcomesChapterListQueryDto } from './alumni-outcomes-geography.dto';

/** Not empty and not only spaces. */
const NOT_BLANK = /\S/;

/**
 * FR-018 draft: every element is entered by the drafter; the server supplies
 * no default for any of them.
 */
export class AlumniWirePrerequisiteDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ format: 'uuid', description: 'One intent per draft' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'ISO 3166-1 alpha-2' })
  @Matches(/^[A-Z]{2}$/)
  country_code!: string;

  @ApiProperty({ description: 'ISO 4217 code' })
  @Matches(/^[A-Z]{3}$/)
  currency!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(200)
  account_ownership_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(200)
  compliance_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(200)
  fees_fx_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(200)
  callback_reconciliation_ref!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(200)
  refund_recovery_ref!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  verified_at!: string;

  @ApiProperty({ format: 'date-time' })
  @IsISO8601({ strict: true })
  valid_until!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(200)
  policy_version_ref!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Matches(NOT_BLANK)
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The version in force this one corrects',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class AlumniWirePrerequisitePublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class AlumniWirePrerequisiteListQueryDto extends AlumniOutcomesChapterListQueryDto {}

export class AlumniWirePrerequisiteDraftResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  replayed!: boolean;
}

export class AlumniWirePrerequisitePublishResultDto extends AlumniWirePrerequisiteDraftResultDto {
  @ApiProperty()
  version!: number;
}

export class AlumniWirePrerequisiteViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiPropertyOptional()
  country_code?: string;

  @ApiPropertyOptional()
  currency?: string;

  @ApiPropertyOptional()
  account_ownership_ref?: string;

  @ApiPropertyOptional()
  compliance_ref?: string;

  @ApiPropertyOptional()
  fees_fx_ref?: string;

  @ApiPropertyOptional()
  callback_reconciliation_ref?: string;

  @ApiPropertyOptional()
  refund_recovery_ref?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  verified_at?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  valid_until?: string;

  @ApiProperty()
  policy_version_ref!: string;

  @ApiProperty()
  reason!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;

  @ApiProperty({ format: 'uuid' })
  drafted_by!: string;

  @ApiProperty({ enum: ['DRAFT', 'PUBLISHED'] })
  state!: 'DRAFT' | 'PUBLISHED';

  @ApiProperty({ type: Number, nullable: true })
  version!: number | null;

  @ApiProperty()
  in_force!: boolean;
}

export class AlumniWirePrerequisitePageDto {
  @ApiProperty({ type: [AlumniWirePrerequisiteViewDto] })
  data!: AlumniWirePrerequisiteViewDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
