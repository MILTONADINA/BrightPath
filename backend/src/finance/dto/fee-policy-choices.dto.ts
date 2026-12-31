import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Matches, Max, Min } from 'class-validator';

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

  /** `next_cursor` of the page before. */
  @ApiPropertyOptional({ maxLength: 221 })
  @IsOptional()
  @Matches(/^([0-9a-f-]{36}|-)(\.([0-9a-f-]{36}|-)){5}$/i)
  cursor?: string;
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

export class FeeChoiceItemDto extends FeeChoiceDto {
  @ApiProperty() category!: string;
  @ApiProperty({ format: 'uuid' }) academic_year_id!: string;
  @ApiProperty({ format: 'uuid' }) grade_level_id!: string;
  @ApiProperty({ type: String, nullable: true }) grade_name!: string | null;
}

/** FR-015: what the fee screens choose from, for one school the caller holds. */
export class FeePolicyChoicesResponseDto {
  /** FR-019.c: every list is one page; `has_more` says another page holds rows. */
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty() has_more!: boolean;
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;

  @ApiProperty({ type: [FeeChoiceSchoolDto] }) schools!: FeeChoiceSchoolDto[];
  @ApiProperty({ type: [FeeChoiceDto] }) academic_years!: FeeChoiceDto[];
  @ApiProperty({ type: [FeeChoiceTermDto] }) terms!: FeeChoiceTermDto[];
  @ApiProperty({ type: [FeeChoiceDto] }) grade_levels!: FeeChoiceDto[];
  @ApiProperty({ type: [FeeChoiceStructureDto] })
  fee_structures!: FeeChoiceStructureDto[];
  @ApiProperty({ type: [FeeChoiceItemDto] }) fee_items!: FeeChoiceItemDto[];
}
