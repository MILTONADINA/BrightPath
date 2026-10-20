import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

/** Page/limit query for academic list endpoints (max 100 rows per page). */
export class AcademicPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/** Prisma skip/take for a validated page query (default page 1, limit 100). */
export function academicPageWindow(query?: AcademicPageQueryDto) {
  const page = query?.page ?? 1;
  const limit = query?.limit ?? 100;
  return { skip: (page - 1) * limit, take: limit };
}
