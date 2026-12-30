import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AcademicListPageQueryDto } from './academic-list-page.dto';

/**
 * Programs list query: the keyset window plus the organization filter. The
 * global pipe forbids non-whitelisted keys, so both filter keys must be
 * declared here for existing clients to keep working.
 */
export class ProgramsListQueryDto extends AcademicListPageQueryDto {
  @ApiPropertyOptional({ description: 'Filter by organization (school)' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  organizationId?: string;

  @ApiPropertyOptional({
    deprecated: true,
    description: 'Legacy alias of organizationId',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  schoolId?: string;
}
