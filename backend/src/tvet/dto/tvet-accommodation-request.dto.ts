import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Feature 91 FR-023. The reason is health data: only the one-request read returns it. */
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class TvetAccommodationSchoolQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
}

export class TvetAccommodationPageQueryDto extends TvetAccommodationSchoolQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Last id of the page' })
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

export class TvetAccommodationLearnerQueryDto extends TvetAccommodationPageQueryDto {
  @ApiPropertyOptional({ description: 'Part of a name or admission number' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class TvetAccommodationAssignedQueryDto extends TvetAccommodationSchoolQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() attempt_id!: string;
}

export class CreateTvetAccommodationRequestDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() student_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() unit_version_id!: string;
  @ApiProperty() @IsString() @Length(1, 100) accommodation_key!: string;
  @ApiProperty({ description: 'Health data', maxLength: 2000 })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
}

export class ApproveTvetAccommodationRequestDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() organization_id!: string;
  @ApiProperty()
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  approval_reference!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
}

export class TvetAccommodationPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class TvetAccommodationRequestSummaryDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty() student_name!: string;
  @ApiProperty({ format: 'uuid' }) unit_version_id!: string;
  @ApiProperty() unit_key!: string;
  @ApiProperty() accommodation_key!: string;
  @ApiProperty() approved!: boolean;
  @ApiProperty({ description: 'True when the caller entered it' })
  entered_by_you!: boolean;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** One request: the only answer that carries the reason. */
export class TvetAccommodationRequestDetailDto extends TvetAccommodationRequestSummaryDto {
  @ApiProperty({ description: 'Health data' }) reason!: string;
}

export class TvetAccommodationRequestCreatedDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() accommodation_key!: string;
}

export class TvetAccommodationRequestPageDto {
  @ApiProperty({ type: [TvetAccommodationRequestSummaryDto] })
  data!: TvetAccommodationRequestSummaryDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: TvetAccommodationPageMetaDto })
  meta!: TvetAccommodationPageMetaDto;
}

export class TvetAccommodationLearnerChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() admission_number!: string;
  @ApiProperty() name!: string;
}

export class TvetAccommodationLearnerChoicePageDto {
  @ApiProperty({ type: [TvetAccommodationLearnerChoiceDto] })
  data!: TvetAccommodationLearnerChoiceDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: TvetAccommodationPageMetaDto })
  meta!: TvetAccommodationPageMetaDto;
}

export class TvetAccommodationAdjustmentChoiceDto {
  @ApiProperty() key!: string;
  @ApiProperty() component!: string;
  @ApiProperty() evidence_form!: string;
}

export class TvetAccommodationUnitChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() unit_key!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ type: [TvetAccommodationAdjustmentChoiceDto] })
  adjustments!: TvetAccommodationAdjustmentChoiceDto[];
}

export class TvetAccommodationUnitChoicePageDto {
  @ApiProperty({ type: [TvetAccommodationUnitChoiceDto] })
  data!: TvetAccommodationUnitChoiceDto[];
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: TvetAccommodationPageMetaDto })
  meta!: TvetAccommodationPageMetaDto;
}

/** What an assigned assessor sees: the approved adjustment and nothing else. */
export class TvetApprovedAdjustmentDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) student_id!: string;
  @ApiProperty({ format: 'uuid' }) unit_version_id!: string;
  @ApiProperty({ format: 'uuid' }) rule_version_id!: string;
  @ApiProperty() accommodation_key!: string;
  @ApiProperty({ type: String, format: 'date-time' }) approved_at!: Date;
}

export class TvetApprovedAdjustmentListDto {
  @ApiProperty({ type: [TvetApprovedAdjustmentDto] })
  data!: TvetApprovedAdjustmentDto[];
}
