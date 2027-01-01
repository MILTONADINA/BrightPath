import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class PlanFeatureCatalogDraftDto {
  @ApiProperty() @IsString() @Length(8, 128) intent_id!: string;

  @ApiProperty({ description: 'Lower-case feature key, for example fees.sms' })
  @IsString()
  @Matches(/^[a-z0-9][a-z0-9._-]{0,99}$/)
  feature_key!: string;

  @ApiProperty() @IsString() @Length(1, 200) @Matches(/\S/) name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(0, 500)
  description?: string;

  @ApiProperty() @IsBoolean() is_active!: boolean;

  @ApiProperty() @IsString() @Length(1, 500) @Matches(/\S/) reason!: string;
}

export class PlanFeatureCatalogQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsUUID() cursor?: string;

  @ApiPropertyOptional({ default: 25, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PlanFeatureCatalogVersionDto {
  @ApiProperty() id!: string;
  @ApiProperty() feature_key!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) description!: string | null;
  @ApiProperty() is_active!: boolean;
  @ApiProperty() reason!: string;
  @ApiProperty() drafted_by!: string;
  @ApiProperty() drafted_at!: string;
  @ApiProperty({ type: String, nullable: true }) published_by!: string | null;
  @ApiProperty({ type: String, nullable: true }) published_at!: string | null;
  @ApiProperty({ description: 'No later draft exists for this key' })
  newest!: boolean;
}

export class PlanFeatureCatalogPageDto {
  @ApiProperty() operator_id!: string;
  @ApiProperty({ type: [PlanFeatureCatalogVersionDto] })
  @Type(() => PlanFeatureCatalogVersionDto)
  items!: PlanFeatureCatalogVersionDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
