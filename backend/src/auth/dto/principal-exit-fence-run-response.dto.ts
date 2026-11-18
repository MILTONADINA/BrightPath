import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** One staff exit fence examined by a cron tick (FEATURE-30 FR-013). */
export class PrincipalExitFenceRunItemDto {
  @ApiProperty({ format: 'uuid' }) fence_id!: string;
  @ApiProperty() due!: boolean;
  @ApiProperty({
    description: 'Work-item state keyed by item name',
    type: 'object',
    additionalProperties: { type: 'string' },
  })
  items!: Record<string, string>;
  @ApiPropertyOptional() failed?: boolean;
}

/** 200 response of GET /internal/cron/principal-exit-fence. */
export class PrincipalExitFenceRunResponseDto {
  @ApiProperty({ enum: [true] }) ok!: true;
  @ApiProperty() ran!: number;
  @ApiProperty({ type: [PrincipalExitFenceRunItemDto] })
  fences!: PrincipalExitFenceRunItemDto[];
}
