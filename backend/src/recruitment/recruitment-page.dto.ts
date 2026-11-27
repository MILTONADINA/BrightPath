import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Keyset page for a recruitment list: at most 100 per page, `after` is the last id returned. */
export class RecruitmentPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The id of the last item of the previous page.',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

export const DEFAULT_RECRUITMENT_PAGE = 25;
