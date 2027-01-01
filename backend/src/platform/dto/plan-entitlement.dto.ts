import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PriceListApproveDto } from '../../platform-pricing/dto/price-list.dto';

export class PlanEntitlementDraftDto extends PriceListApproveDto {
  @ApiProperty()
  @Matches(/\S/)
  @MaxLength(100)
  plan_tier!: string;

  @ApiProperty()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/)
  feature_key!: string;

  @ApiProperty()
  @IsBoolean()
  is_enabled!: boolean;

  @ApiPropertyOptional({ type: Number, nullable: true })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  limit_value?: number | null;

  @ApiProperty({ format: 'date-time' })
  @IsDateString({ strict: true })
  @Matches(/T.*(Z|[+-]\d\d:\d\d)$/)
  effective_at!: string;

  @ApiProperty()
  @Matches(/\S/)
  @MaxLength(500)
  reason!: string;
}

export class PlanEntitlementQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PlanEntitlementVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() plan_tier!: string;
  @ApiProperty() feature_key!: string;
  @ApiProperty() is_enabled!: boolean;
  @ApiProperty({ type: Number, nullable: true }) limit_value!: number | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) price_list_version_id!: string;
  @ApiProperty({ format: 'date-time' }) effective_at!: string;
  @ApiProperty({ format: 'uuid' }) drafted_by!: string;
  @ApiProperty({ format: 'date-time' }) drafted_at!: string;
  @ApiProperty({ type: Number, nullable: true }) version!: number | null;
  @ApiProperty({ type: String, nullable: true }) published_by!: string | null;
  @ApiProperty({ type: String, nullable: true }) published_at!: string | null;
  @ApiProperty() superseded!: boolean;
}

export class PlanEntitlementPageDto {
  @ApiProperty({ format: 'uuid' }) operator_id!: string;
  @ApiProperty({ type: [PlanEntitlementVersionDto] })
  items!: PlanEntitlementVersionDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}

export class PlanChoiceQueryDto extends PlanEntitlementQueryDto {
  @ApiProperty({ enum: ['plan', 'feature'] })
  @IsIn(['plan', 'feature'])
  kind!: string;
}

export class PlanChoiceDto {
  @ApiProperty() name!: string;
  @ApiProperty() value!: string;
}

export class PlanChoicePageDto {
  @ApiProperty({ type: [PlanChoiceDto] }) items!: PlanChoiceDto[];
  @ApiProperty({ type: String, nullable: true }) next_cursor!: string | null;
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
}
