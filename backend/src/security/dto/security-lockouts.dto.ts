import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LIST_CURSOR_MAX_LENGTH,
  LIST_CURSOR_PATTERN,
  LIST_CURSOR_QUERY_DESCRIPTION,
  LIST_CURSOR_RESPONSE_DESCRIPTION,
} from '../../common/bound-list-cursor.helper';

export class SecurityLockoutsQueryDto {
  @ApiPropertyOptional({
    description: LIST_CURSOR_QUERY_DESCRIPTION,
    maxLength: LIST_CURSOR_MAX_LENGTH,
  })
  @IsOptional()
  @IsString()
  @MaxLength(LIST_CURSOR_MAX_LENGTH)
  @Matches(LIST_CURSOR_PATTERN)
  cursor?: string;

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
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [SecurityLockoutEventDto] })
  data!: SecurityLockoutEventDto[];

  @ApiProperty({
    deprecated: true,
    description: 'Always 1: pages are reached through next_cursor',
  })
  page!: number;

  @ApiProperty({
    type: String,
    nullable: true,
    description: LIST_CURSOR_RESPONSE_DESCRIPTION,
  })
  next_cursor!: string | null;

  @ApiProperty()
  limit!: number;

  @ApiProperty()
  has_more!: boolean;
}
