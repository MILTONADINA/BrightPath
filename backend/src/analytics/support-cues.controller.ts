import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import { GenerateSupportCueDto } from './dto/support-cue.dto';
import { SupportCueGenerationService } from './support-cue-generation.service';

/** Reviewer and generator capability; the leaf is checked in the store too (FR-005). */
const CUE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
] as const;

/**
 * FR-005 / US-63.2: generates a SUGGESTED support cue from a stored indicator
 * value. The value is read tenant-scoped first, the caller must hold authority
 * in its school, and the service then predicates the same tenant and school.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/support-cues')
@UseGuards(SupabaseGuard, RolesGuard)
export class SupportCuesController {
  constructor(
    private readonly generation: SupportCueGenerationService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('indicator-values/:valueId/cues')
  @HttpCode(HttpStatus.CREATED)
  @Roles(...CUE_ROLES)
  @ApiOperation({
    summary: 'Generate a SUGGESTED support cue from a partial indicator value',
  })
  @ApiParam({ name: 'valueId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    description: 'SUGGESTED cue created or replayed',
  })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({
    status: 404,
    description: 'Indicator value not found in scope',
  })
  @ApiResponse({ status: 409, description: 'Intent reused for another value' })
  @ApiResponse({
    status: 422,
    description: 'Value is complete or has no data; no cue is generated',
  })
  async generateFromValue(
    @Param('valueId', ParseUUIDPipe) valueId: string,
    @Body() dto: GenerateSupportCueDto,
    @Req() req: RoleScopedRequest,
  ) {
    const context = analyticsAccessContext(req);
    const value = await this.prisma.participation_indicator_values.findFirst({
      where: { id: valueId, tenant_id: context.tenantId },
      select: { organization_id: true },
    });
    if (!value) {
      throw new NotFoundException({ code: 'SUPPORT_CUE.VALUE.NOT_FOUND' });
    }
    assertScopeCoversOrganization(
      context.organizationScope,
      value.organization_id,
      'that school',
    );
    return this.generation.generateFromIndicatorValue(
      { tenantId: context.tenantId, organizationId: value.organization_id },
      req.user.sub,
      { valueId, intentId: dto.intent_id },
    );
  }
}
