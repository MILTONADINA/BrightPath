import { CanonicalUuid } from '../../common/validation/canonical-uuid';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const ENROLMENT_MEMBERSHIP_PAGE_MAX = 100;

/** GET /enrolment-memberships (feature 31 FR-042). No school or tenant: both come from the session. */
export class ListEnrolmentMembershipsQueryDto {
  @ApiProperty({
    description: 'A published or superseded version of the cohort to list',
    format: 'uuid',
  })
  @CanonicalUuid()
  @IsUUID()
  cohort_version_id!: string;

  @ApiPropertyOptional({
    default: 50,
    maximum: ENROLMENT_MEMBERSHIP_PAGE_MAX,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(ENROLMENT_MEMBERSHIP_PAGE_MAX)
  limit?: number;

  @ApiPropertyOptional({
    description: 'nextCursor of the previous page',
    format: 'uuid',
  })
  @IsOptional()
  @CanonicalUuid()
  @IsUUID()
  cursor?: string;
}
