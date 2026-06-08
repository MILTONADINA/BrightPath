import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

/**
 * Query params for GET /rubrics. `activeOnly` narrows the (currently empty)
 * result set to active rubrics once a backing table exists.
 */
export class ListRubricsDto {
  @ApiPropertyOptional({
    description: 'Return only active rubrics',
    type: Boolean,
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  activeOnly?: boolean;
}
