import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';
import { TenancyLifecycleDomainClaimResponseDto } from './domain-claim.dto';
import { TenancyLifecycleSlugClaimResponseDto } from './slug-claim.dto';

export class OwnerClaimsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class OwnerDomainClaimsDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [TenancyLifecycleDomainClaimResponseDto], maxItems: 20 })
  items!: TenancyLifecycleDomainClaimResponseDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

export class OwnerSlugClaimsDto {
  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';

  @ApiProperty({ type: [TenancyLifecycleSlugClaimResponseDto], maxItems: 20 })
  items!: TenancyLifecycleSlugClaimResponseDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}
