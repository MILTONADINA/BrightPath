import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class TvetRuleChoicesQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  programme_id?: string;
}

export class TvetInvalidationChoicesQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;
}

export class TvetProgrammeChoiceView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class TvetCertificationChoiceView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  version_no!: number;

  @ApiProperty()
  source!: string;
}

export class TvetRuleChoicesView {
  @ApiProperty({ type: [TvetProgrammeChoiceView] })
  programmes!: TvetProgrammeChoiceView[];

  @ApiProperty({ type: [TvetCertificationChoiceView] })
  certification_rule_versions!: TvetCertificationChoiceView[];
}

export class TvetLearnerChoiceView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  label!: string;
}

export class TvetOutcomeChoiceView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  rule_version_id!: string;

  @ApiProperty()
  component_key!: string;

  @ApiProperty()
  value!: string;

  @ApiProperty({ format: 'date-time', type: String })
  recorded_at!: Date;
}

export class TvetInvalidationChoicesView {
  @ApiProperty({ type: [TvetLearnerChoiceView] })
  learners!: TvetLearnerChoiceView[];

  @ApiProperty({ type: [TvetOutcomeChoiceView] })
  outcomes!: TvetOutcomeChoiceView[];
}

export class TvetVoidedResultsQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TvetVoidedResultView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: ['component_outcome', 'award_decision'] })
  kind!: 'component_outcome' | 'award_decision';

  @ApiProperty()
  learner!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  result!: string;

  @ApiProperty({ type: String, nullable: true })
  recorded_by!: string | null;
}

export class TvetVoidedResultsView {
  @ApiProperty({ type: String, nullable: true })
  requested_by!: string | null;

  @ApiProperty()
  total!: number;

  @ApiProperty({ type: [TvetVoidedResultView] })
  data!: TvetVoidedResultView[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
