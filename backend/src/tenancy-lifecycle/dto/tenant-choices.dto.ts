import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class TenancyLifecycleTenantChoicesQueryDto {
  @ApiPropertyOptional({ default: 100, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export class TenancyLifecycleTenantChoiceDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ type: String, nullable: true }) domain!: string | null;
}

export class TenancyLifecycleTenantChoicesDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] }) pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TenancyLifecycleTenantChoiceDto], maxItems: 100 })
  items!: TenancyLifecycleTenantChoiceDto[];
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class TenancyLifecycleChosenSubscriptionRowDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() status!: string;
}

export class TenancyLifecycleChosenSubscriptionDto {
  @ApiProperty({
    type: TenancyLifecycleChosenSubscriptionRowDto,
    nullable: true,
  })
  subscription!: TenancyLifecycleChosenSubscriptionRowDto | null;
}
