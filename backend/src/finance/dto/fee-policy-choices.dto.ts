import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class FeePolicyChoicesQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class FeeChoiceSchoolDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) currency!: string | null;
}

export class FeeChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
}

export class FeeChoiceTermDto extends FeeChoiceDto {
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
}

export class FeeChoiceStructureDto extends FeeChoiceDto {
  @ApiProperty() category!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  grade_level_id!: string | null;
  @ApiProperty({ type: String, nullable: true }) grade_name!: string | null;
  @ApiProperty() is_active!: boolean;
}

/** FR-015: what the fee screens choose from, for one school the caller holds. */
export class FeePolicyChoicesResponseDto {
  /** Every list is whole: a longer one is refused, never cut. */
  @ApiProperty({ enum: ['STATIC_BOUNDED'] }) pagination!: 'STATIC_BOUNDED';

  @ApiProperty({ type: [FeeChoiceSchoolDto] }) schools!: FeeChoiceSchoolDto[];
  @ApiProperty({ type: [FeeChoiceDto] }) academic_years!: FeeChoiceDto[];
  @ApiProperty({ type: [FeeChoiceTermDto] }) terms!: FeeChoiceTermDto[];
  @ApiProperty({ type: [FeeChoiceDto] }) grade_levels!: FeeChoiceDto[];
  @ApiProperty({ type: [FeeChoiceStructureDto] })
  fee_structures!: FeeChoiceStructureDto[];
}
