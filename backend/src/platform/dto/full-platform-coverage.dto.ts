import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { COVERAGE_FAMILY_STATES } from '../../common/graph-full-platform-coverage-policy-helper';

/**
 * Feature 61 FR-007: the census read accepts ONLY paging inputs. A caller
 * cannot choose the profile, tenant or country; the global ValidationPipe
 * (`forbidNonWhitelisted`) rejects `profileId`, `tenantId`, `country` or any
 * other property.
 */
export class FullPlatformCoverageCensusQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ description: 'Opaque cursor from page.next' })
  @IsOptional()
  @Matches(/^\d{1,7}$/)
  cursor?: string;
}

export class FullPlatformCoverageFamilyParamDto {
  @ApiProperty({
    description: 'Family id exactly as in the register',
    example: 'BP-TERTIARY',
  })
  @Matches(/^[A-Z][A-Z0-9-]{1,63}$/)
  familyId!: string;
}

export class FullPlatformCoverageCountsDto {
  @ApiProperty() unmapped_required_outcome!: number;
  @ApiProperty() missing_country_institution_evidence!: number;
  @ApiProperty() required_cells!: number;
  @ApiProperty() evidenced_cells!: number;
}

export class FullPlatformCoveragePageDto {
  @ApiProperty({ type: String, nullable: true }) next!: string | null;
}

export class FullPlatformCoverageCensusResponseDto {
  @ApiProperty({
    enum: ['OPEN', 'CLOSED'],
    description:
      'Full-platform completion gate. Separate from any release-profile result; a green pilot never closes it.',
  })
  gate!: 'OPEN' | 'CLOSED';
  @ApiProperty({ type: FullPlatformCoverageCountsDto })
  counts!: FullPlatformCoverageCountsDto;
  @ApiProperty({
    type: [String],
    description: 'One page (at most 100) of open reasons',
  })
  openReasons!: string[];
  @ApiProperty({ type: FullPlatformCoveragePageDto })
  page!: FullPlatformCoveragePageDto;
  @ApiProperty({
    description: 'Server time of this evaluation; never cached as current',
  })
  evaluatedAt!: string;
  @ApiProperty({ description: 'SHA-256 of the register snapshot evaluated' })
  registerDigest!: string;
}

export class FullPlatformCoverageFamilyResponseDto {
  @ApiProperty() familyId!: string;
  @ApiProperty({ enum: COVERAGE_FAMILY_STATES }) state!: string;
  @ApiProperty({
    description: 'Count of outstanding (unmapped) required outcomes',
  })
  outstandingOutcome!: number; // justified: count of unmapped outcomes, not a balance
  @ApiProperty({
    type: [String],
    description: 'Retained evidence references (at most 100)',
  })
  evidenceRefs!: string[];
}
