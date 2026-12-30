import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { ProviderDataExchangeImportDto } from './dto/provider-data-exchange-import.dto';
import { ProviderDataExchangeImportService } from './provider-data-exchange-import.service';
import { ApiImportResults } from './provider-data-exchange-import.swagger';

/**
 * Feature 74 FR-005 / US-74.2: inbound authoritative results. Role rank only
 * admits the request; `exchange.import.create` is deny-by-default
 * (OWNER-GRANT-001). Online-only; the shared global IdempotencyInterceptor
 * honours Idempotency-Key and the body intent_id is the durable replay key.
 */
@ApiTags('Provider data exchange')
@ApiBearerAuth('supabase-jwt')
@Throttle({ medium: { limit: 10, ttl: 60_000 } })
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Missing capability (CAPABILITY_REQUIRED)',
})
@Controller('exchange')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class ProviderDataExchangeImportController {
  constructor(private readonly imports: ProviderDataExchangeImportService) {}

  @Post('imports')
  @ApiImportResults()
  // Refusal-only in release 1 (O-74-3: no import connection; the
  // exchange.import.create grant is empty), so no 2xx is published: feature 74
  // defines no import success body. The 403 every caller receives today is
  // declared here, on the route.
  @ApiResponse({
    status: 403,
    description:
      'CAPABILITY_REQUIRED (exchange.import.create, deny-by-default)',
  })
  importResults(
    @Req() req: AuthenticatedRequest,
    @Body() dto: ProviderDataExchangeImportDto,
  ): Promise<never> {
    return this.imports.importResults(
      requestActorId(req),
      requestTenantId(req),
      req.authorizedRoles ?? req.userRoles ?? [],
      dto,
    );
  }
}
