import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  ActivateGradingScaleDto,
  GradingScaleBandQueryDto,
} from './dto/grading-scale-version.dto';
import { GradingScaleVersionService } from './grading-scale-version.service';
import {
  GradingScaleBandLookupResponseDto,
  GradingScaleVersionResponseDto,
} from './dto/grading-scale-version-response.dto';

/**
 * FR-003 / US-90.2 / FR-005: activates a grading scale version (refused for a gap
 * or overlap) and looks up the band in force for one input.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/scale-versions')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradingScaleVersionController {
  constructor(private readonly scales: GradingScaleVersionService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Activate a grading scale version; 422 GRADING.SCALE.GAP / OVERLAP names the first failing input',
  })
  @ApiCreatedResponse({ type: GradingScaleVersionResponseDto })
  activateVersion(
    @Body() dto: ActivateGradingScaleDto,
    @Req() req: RoleScopedRequest,
  ): Promise<GradingScaleVersionResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.scales.activateVersion(tenantId, req.user.sub, dto);
  }

  @Get('current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Read the grading scale version in force; 422 GRADING.SCALE.NOT_CONFIGURED when none',
  })
  @ApiOkResponse({ type: GradingScaleVersionResponseDto })
  currentVersion(
    @Req() req: RoleScopedRequest,
  ): Promise<GradingScaleVersionResponseDto> {
    return this.scales.currentVersion(requireTenantId(req.user.tenant_id));
  }

  @Get('current/band')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Band for one exact input under the scale in force; unit must match; rounding only as declared',
  })
  @ApiOkResponse({ type: GradingScaleBandLookupResponseDto })
  bandFor(
    @Query() query: GradingScaleBandQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<GradingScaleBandLookupResponseDto> {
    return this.scales.bandFor(requireTenantId(req.user.tenant_id), query);
  }
}
