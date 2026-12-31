import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MAPPING_PAGE_MAX = 100;

export class MappingSchoolDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  organization_id!: string;
}

export class MappingPageQueryDto extends MappingSchoolDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'next_cursor' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: MAPPING_PAGE_MAX })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAPPING_PAGE_MAX)
  limit?: number;
}

export class EndOfferingSectionMappingDto extends MappingSchoolDto {
  @ApiProperty({ maxLength: 128, description: 'Replay key of this act' })
  @IsString()
  @Matches(/\S/)
  @MaxLength(128)
  intent_id!: string;
}

export class CreateOfferingSectionMappingDto extends EndOfferingSectionMappingDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  offering_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_section_id!: string;
}

export class OfferingSectionMappingView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) offering_id!: string;
  @ApiProperty() offering_label!: string;
  @ApiProperty({ format: 'uuid' }) class_section_id!: string;
  @ApiProperty() class_section_name!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  ended_at!: Date | null;
}

export class MappingChoiceView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() label!: string;
}

class MappingPage {
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class OfferingSectionMappingPageView extends MappingPage {
  @ApiProperty({
    type: [OfferingSectionMappingView],
    maxItems: MAPPING_PAGE_MAX,
  })
  items!: OfferingSectionMappingView[];
}

export class MappingChoicePageView extends MappingPage {
  @ApiProperty({ type: [MappingChoiceView], maxItems: MAPPING_PAGE_MAX })
  items!: MappingChoiceView[];
}
