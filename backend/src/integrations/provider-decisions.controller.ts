import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requestTenantId } from '../common/request-identity';
import {
  ProviderCustodyAdmissionGuard,
  ProviderCustodyOperationTag,
} from './provider-custody-admission.guard';
import { ProviderDecisionsService } from './provider-decisions.service';
import {
  ProviderCustodyDecisionListQueryDto,
  ProviderCustodyDecisionPageDto,
} from './dto/provider-custody.dto';

/**
 * Secret-free provider-operation decision reads (feature 73 FR-013). Decision
 * rows are written only by the reviewed control-plane process, never here.
 * Disabled in every profile (`integrations.provider_decisions.read`).
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'RELEASE.OPERATION.DISABLED' })
@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard, ProviderCustodyAdmissionGuard)
export class ProviderDecisionsController {
  constructor(private readonly decisions: ProviderDecisionsService) {}

  @Get('decisions')
  @ProviderCustodyOperationTag('integrations.provider_decisions.read')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'List provider-operation decisions (secret-free)' })
  @ApiResponse({ status: 200, type: ProviderCustodyDecisionPageDto })
  async listDecisions(
    @Query() query: ProviderCustodyDecisionListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<ProviderCustodyDecisionPageDto> {
    return this.decisions.list(requestTenantId(req), query.limit, query.cursor);
  }
}
