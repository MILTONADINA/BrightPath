import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { FullPlatformCoverageService } from './full-platform-coverage.service';
import {
  FullPlatformCoverageCensusQueryDto,
  FullPlatformCoverageCensusResponseDto,
  FullPlatformCoverageFamilyParamDto,
  FullPlatformCoverageFamilyResponseDto,
} from './dto/full-platform-coverage.dto';

/**
 * Feature 61 FR-007: read-only control-plane coverage operations. Platform
 * operator only (no tenant, school or group-root grant reaches them); no
 * tenant data; nothing is accepted that selects a profile, tenant or country.
 * In restricted runtimes ReleaseAdmissionGuard still answers 503 first.
 */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/coverage')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
@ApiUnauthorizedResponse({ description: 'Not authenticated' })
@ApiForbiddenResponse({ description: 'Not a platform operator' })
@ApiServiceUnavailableResponse({ description: 'Release authority unavailable' })
export class FullPlatformCoverageController {
  constructor(private readonly coverage: FullPlatformCoverageService) {}

  @Get('census')
  @Throttle({ medium: { limit: 30, ttl: 10_000 } })
  @ApiOperation({
    summary: 'Full-platform census gate (operator only)',
    description:
      'Returns the full-platform completion gate, its counts and one page of open reasons. ' +
      'Example: gate OPEN while required cells have no evidence. A pilot profile result never closes this gate.',
  })
  @ApiOkResponse({ type: FullPlatformCoverageCensusResponseDto })
  census(
    @Query() query: FullPlatformCoverageCensusQueryDto,
  ): FullPlatformCoverageCensusResponseDto {
    return this.coverage.census(query);
  }

  @Get('families/:familyId')
  @Throttle({ medium: { limit: 30, ttl: 10_000 } })
  @ApiOperation({
    summary: 'One capability family coverage state (operator only)',
  })
  @ApiOkResponse({ type: FullPlatformCoverageFamilyResponseDto })
  @ApiNotFoundResponse({ description: 'Family id not in the register' })
  family(
    @Param() params: FullPlatformCoverageFamilyParamDto,
  ): FullPlatformCoverageFamilyResponseDto {
    return this.coverage.family(params.familyId);
  }
}
