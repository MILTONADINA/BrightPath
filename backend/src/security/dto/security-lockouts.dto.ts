import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class SecurityLockoutsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 1000, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SecurityLockoutEventDto {
  @ApiProperty({ type: String, format: 'date-time' })
  occurred_at!: Date;

  @ApiProperty({ enum: ['login', 'ceremony'] })
  route_class!: 'login' | 'ceremony';

  @ApiProperty({ enum: ['pair', 'address', 'ceiling', 'global'] })
  ceiling!: 'pair' | 'address' | 'ceiling' | 'global';

  @ApiProperty({
    description: 'Budget window, not a claim of current lock state',
  })
  window_seconds!: number;
}

export class SecurityLockoutsPageDto {
  @ApiProperty({ type: [SecurityLockoutEventDto] })
  data!: SecurityLockoutEventDto[];

  @ApiProperty()
  page!: number;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  has_more!: boolean;
}
