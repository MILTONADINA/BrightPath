import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Feature 77 FR-032: the student's own research projects, keyset paged. */
export const OWN_PROJECT_PAGE_DEFAULT = 25;
export const OWN_PROJECT_PAGE_MAX = 100;

export class UniversityResearchOwnProjectsQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: OWN_PROJECT_PAGE_MAX,
    default: OWN_PROJECT_PAGE_DEFAULT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(OWN_PROJECT_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({
    description: 'next_cursor from the previous page (a project id)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class UniversityResearchOwnProjectViewDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  title!: string;
}

export class UniversityResearchOwnProjectPageDto {
  @ApiProperty({ type: [UniversityResearchOwnProjectViewDto] })
  items!: UniversityResearchOwnProjectViewDto[];

  @ApiProperty({ minimum: 1, maximum: OWN_PROJECT_PAGE_MAX })
  limit!: number;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Pass as cursor for the next page; NULL on the last page',
  })
  next_cursor!: string | null;

  @ApiProperty({ enum: ['LIVE_KEYSET'] })
  pagination!: 'LIVE_KEYSET';
}
