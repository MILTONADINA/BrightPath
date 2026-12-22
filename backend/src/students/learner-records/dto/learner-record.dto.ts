import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDefined,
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
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  LEARNER_RECORD_ACTIONS,
  type LearnerRecordAction,
} from '../learner-record.types';

export const CALENDAR_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Fields every draft carries, whatever the family. */
export class LearnerRecordDraftDto {
  @ApiProperty({ format: 'uuid', description: 'Applies the write once' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Set to supersede an existing record',
  })
  @IsOptional()
  @IsUUID()
  record_id?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483646)
  base_version?: number;

  @ApiPropertyOptional({ enum: LEARNER_RECORD_ACTIONS, default: 'SET' })
  @IsOptional()
  @IsIn(LEARNER_RECORD_ACTIONS)
  action?: LearnerRecordAction;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason?: string;
}

export class AchievementContentDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  achievement_type!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiProperty({ format: 'date' })
  @Matches(CALENDAR_DAY)
  @IsISO8601({ strict: true })
  achievement_date!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  award_name?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  competition_level?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  position?: string;
}

export class AchievementDraftDto extends LearnerRecordDraftDto {
  @ApiPropertyOptional({ type: AchievementContentDto })
  @ValidateIf((draft: LearnerRecordDraftDto) => draft.action !== 'REVOKE')
  @IsDefined()
  @ValidateNested()
  @Type(() => AchievementContentDto)
  achievement?: AchievementContentDto;
}

/** FR-015: the drafter supplies no issue date, issuer or verification code. */
export class CertificateContentDto {
  @ApiProperty({ maxLength: 100 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  certificate_type!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @Matches(/\S/)
  @MaxLength(255)
  title!: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(CALENDAR_DAY)
  @IsISO8601({ strict: true })
  valid_until?: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'The number the school gives; none is generated',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  certificate_number?: string;
}

export class CertificateDraftDto extends LearnerRecordDraftDto {
  @ApiPropertyOptional({ type: CertificateContentDto })
  @ValidateIf((draft: LearnerRecordDraftDto) => draft.action !== 'REVOKE')
  @IsDefined()
  @ValidateNested()
  @Type(() => CertificateContentDto)
  certificate?: CertificateContentDto;
}

export class MembershipContentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  team_id!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  position?: string;

  @ApiPropertyOptional({ type: 'integer', minimum: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  jersey_number?: number;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @Matches(CALENDAR_DAY)
  @IsISO8601({ strict: true })
  joined_date?: string;
}

export class MembershipDraftDto extends LearnerRecordDraftDto {
  @ApiPropertyOptional({ type: MembershipContentDto })
  @ValidateIf((draft: LearnerRecordDraftDto) => draft.action !== 'REVOKE')
  @IsDefined()
  @ValidateNested()
  @Type(() => MembershipContentDto)
  membership?: MembershipContentDto;
}

export class PublishLearnerRecordDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'School of the version' })
  @IsUUID()
  school_id!: string;
}

export class LearnerRecordListQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  school_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}
