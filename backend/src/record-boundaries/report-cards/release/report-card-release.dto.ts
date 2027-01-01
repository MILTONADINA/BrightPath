import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';

const PAIR =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

class PageQueryDto {
  @ApiPropertyOptional({ maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ReportCardReleaseRunsQueryDto extends PageQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(PAIR)
  after?: string;
}

export class ReportCardReleaseRecipientsQueryDto extends PageQueryDto {
  @ApiProperty()
  @IsUUID()
  organization_id!: string;

  @ApiProperty()
  @IsUUID()
  term_id!: string;

  @ApiProperty()
  @IsUUID()
  class_section_id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class ReportCardReleaseOutcomesQueryDto extends PageQueryDto {
  @ApiProperty()
  @IsUUID()
  organization_id!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class ReportCardReleaseDto {
  @ApiProperty()
  @IsUUID()
  intent_id!: string;

  @ApiProperty()
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'The version of the run that was read' })
  @Matches(/^[0-9a-f]{64}$/)
  version!: string;
}

export class ReportCardReleaseDraftDto extends ReportCardReleaseDto {
  @ApiProperty()
  @IsUUID()
  term_id!: string;

  @ApiProperty()
  @IsUUID()
  class_section_id!: string;
}

export class ReportCardReleaseRunView {
  @ApiProperty() organization_id!: string;
  @ApiProperty() term_id!: string;
  @ApiProperty() class_section_id!: string;
  @ApiProperty() term_name!: string;
  @ApiProperty() class_section_name!: string;
}

export class ReportCardReleaseRunPageDto {
  @ApiProperty({ type: [ReportCardReleaseRunView] })
  data!: ReportCardReleaseRunView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class ReportCardReleaseGuardianView {
  @ApiProperty() guardian_id!: string;
  @ApiProperty() name!: string;
  @ApiProperty() receives!: boolean;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
}

export class ReportCardReleaseLearnerView {
  @ApiProperty() student_id!: string;
  @ApiProperty() issue_id!: string;
  @ApiProperty({ type: String, nullable: true }) name!: string | null;
  @ApiProperty({ type: String, nullable: true })
  admission_number!: string | null;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty({ type: [ReportCardReleaseGuardianView] })
  guardians!: ReportCardReleaseGuardianView[];
}

export class ReportCardReleaseDraftStateView {
  @ApiProperty() id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() version!: string;
  @ApiProperty() drafted_by_you!: boolean;
}

export class ReportCardReleaseRecipientsDto {
  @ApiProperty() version!: string;
  @ApiProperty() learner_count!: number;
  @ApiProperty({ type: [ReportCardReleaseLearnerView] })
  data!: ReportCardReleaseLearnerView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: ReportCardReleaseDraftStateView, nullable: true })
  draft!: ReportCardReleaseDraftStateView | null;
}

export class ReportCardReleaseView {
  @ApiProperty() id!: string;
  @ApiProperty() state!: string;
  @ApiProperty() version!: string;
  @ApiProperty({ type: String, nullable: true }) released_at!: string | null;
}

export class ReportCardReleaseOutcomeView {
  @ApiProperty() student_id!: string;
  @ApiProperty({ type: String, nullable: true }) name!: string | null;
  @ApiProperty() outcome!: string;
  @ApiProperty({ type: String, nullable: true }) reason!: string | null;
  @ApiProperty() guardian_count!: number;
}

export class ReportCardReleaseOutcomePageDto {
  @ApiProperty({ type: [ReportCardReleaseOutcomeView] })
  data!: ReportCardReleaseOutcomeView[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
