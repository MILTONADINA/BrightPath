import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsInt, IsUUID, Max, Min } from 'class-validator';
import { INSTITUTION_TYPES } from '../organization-institutions-taxonomy.constants';
import {
  InstitutionModelAppendTaxonomyDto,
  InstitutionModelPolicyVersionResponseDto,
  InstitutionModelPublishPolicyDto,
  InstitutionModelTaxonomyVersionResponseDto,
} from './organization-institutions.dto';

const INT4 = 2147483647;
const BASE = {
  minimum: 0,
  maximum: INT4,
  description: 'Current version_no; 0 only while no version exists.',
};

export class InstitutionModelDraftPolicyDto extends OmitType(
  InstitutionModelPublishPolicyDto,
  ['base_version_no'] as const,
) {
  @ApiProperty(BASE)
  @IsInt()
  @Min(0)
  @Max(INT4)
  base_version_no!: number;
}

export class InstitutionModelDraftTaxonomyDto extends OmitType(
  InstitutionModelAppendTaxonomyDto,
  ['base_version_no'] as const,
) {
  @ApiProperty(BASE)
  @IsInt()
  @Min(0)
  @Max(INT4)
  base_version_no!: number;
}

export class InstitutionModelPublicationDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  draft_id!: string;

  @ApiProperty({
    minimum: 1,
    maximum: INT4,
    description: 'The draft number the publisher read.',
  })
  @IsInt()
  @Min(1)
  @Max(INT4)
  draft_no!: number;
}

class InstitutionModelDraftBaseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() draft_no!: number;
  @ApiProperty() base_version_no!: number;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time', type: String }) created_at!: Date;
}

export class InstitutionModelTaxonomyDraftResponseDto extends InstitutionModelDraftBaseDto {
  @ApiProperty({ enum: INSTITUTION_TYPES }) institution_type!: string;
  @ApiProperty({ nullable: true, type: String }) local_label!: string | null;
}

export class InstitutionModelPolicyDraftResponseDto extends InstitutionModelDraftBaseDto {
  @ApiProperty({ format: 'date-time', type: String }) effective_from!: Date;
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  effective_to!: Date | null;
  @ApiProperty() age_of_majority_years!: number;
  @ApiProperty() minor_requires_guardian!: boolean;
  @ApiProperty() adult_guardian_access!: string;
  @ApiProperty() calendar_ref!: string;
  @ApiProperty() timezone!: string;
  @ApiProperty() grading_scheme_ref!: string;
  @ApiProperty() attendance_mode!: string;
  @ApiProperty() notify_guardian_of_minor_absence!: boolean;
}

export class InstitutionModelLatestTaxonomyDraftDto {
  @ApiProperty({
    type: InstitutionModelTaxonomyDraftResponseDto,
    nullable: true,
  })
  draft!: InstitutionModelTaxonomyDraftResponseDto | null;
  @ApiProperty({ description: 'The base a new draft states; 0 when none.' })
  current_version_no!: number;
}

export class InstitutionModelLatestPolicyDraftDto {
  @ApiProperty({
    type: InstitutionModelPolicyDraftResponseDto,
    nullable: true,
  })
  draft!: InstitutionModelPolicyDraftResponseDto | null;
  @ApiProperty({ description: 'The base a new draft states; 0 when none.' })
  current_version_no!: number;
}

export class InstitutionModelPublishedPolicyDto extends InstitutionModelPolicyVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) published_by!: string;
}

export class InstitutionModelPublishedTaxonomyDto extends InstitutionModelTaxonomyVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) published_by!: string;
}
