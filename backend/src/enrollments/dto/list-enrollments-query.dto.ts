import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { ENROLLMENT_STATUS_FILTER_VALUES } from '../../students/enrollment-status';
import { OffsetPaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * Filters and pagination accepted by GET /enrollments.
 *
 * All query keys deliberately live on one DTO. With the application's global
 * `forbidNonWhitelisted` pipe, splitting pagination and named filters across
 * multiple `@Query()` parameters makes each DTO reject the other one's keys.
 */
export class ListEnrollmentsQueryDto extends OffsetPaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by class section',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  classSectionId?: string;

  @ApiPropertyOptional({
    description: 'Filter by academic year',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({
    description: 'Filter by enrollment status',
    enum: ENROLLMENT_STATUS_FILTER_VALUES,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsIn(ENROLLMENT_STATUS_FILTER_VALUES)
  status?: string;
}
