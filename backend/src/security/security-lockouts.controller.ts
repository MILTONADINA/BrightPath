import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  AuditDisclosureGuard,
  AuditDisclosureRoute,
} from '../audit/audit-disclosure.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { SecurityLockoutsService } from './security-lockouts.service';
import { SecurityLockoutsGuard } from './security-lockouts.guard';
import {
  SecurityLockoutsPageDto,
  SecurityLockoutsQueryDto,
} from './dto/security-lockouts.dto';

@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Operation not permitted' })
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard, SecurityLockoutsGuard)
export class SecurityLockoutsController {
  constructor(private readonly lockouts: SecurityLockoutsService) {}

  @Get('lockouts')
  @Roles(UserRole.SECURITY)
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({ route: 'GET /security/lockouts', scope: 'tenant' })
  @ApiOperation({
    summary: 'Read redacted sign-in and recovery lockout events in your tenant',
  })
  @ApiOkResponse({ type: SecurityLockoutsPageDto })
  @ProjectResponseOnto(SecurityLockoutsPageDto)
  list(
    @Req() req: RoleScopedRequest,
    @Query() query: SecurityLockoutsQueryDto,
  ) {
    return this.lockouts.list(requireTenantId(req.user?.tenant_id), query);
  }
}
