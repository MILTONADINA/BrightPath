import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

/**
 * Query filters for the timetable auto-generator bootstrap
 * (GET /academic/timetable/init-data). Both filters are optional; the caller's
 * tenant is always resolved server-side from the JWT and never trusted from the
 * client. `schoolId` is the authorized organization scope for every returned
 * aggregate; class sections are resolved through their class/program owner.
 */
export class TimetableInitQueryDto {
  @ApiPropertyOptional({
    description: 'Organization/school id for the complete generator payload',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  schoolId?: string;

  @ApiPropertyOptional({
    description: 'Academic year id — narrows class sections and enrollments',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;
}
