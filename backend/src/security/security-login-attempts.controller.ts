import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SecurityLoginAttemptsService } from './security-login-attempts.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SameTenantUserGuard } from './same-tenant-user.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { LoginAttemptsQueryDto } from './dto/security-extras.dto';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: Request) =>
  requireActorId((req.user as { sub?: string })?.sub);
const ADMINS = [UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER];

/**
 * Read side of the login-attempts audit trail. The write side (POST/DELETE
 * /security/login-attempts) lives on SecurityWriteController. The static
 * `failed-count` route is declared BEFORE the `:userId` route so it is not
 * captured by the UUID param matcher.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard, SameTenantUserGuard)
export class SecurityLoginAttemptsController {
  constructor(private readonly service: SecurityLoginAttemptsService) {}

  @Get('login-attempts/failed-count')
  @SkipRoles()
  @ApiOperation({
    summary: "Count of the caller's own recent failed login attempts",
  })
  failedCount(@Req() req: Request) {
    return this.service.failedCount(sub(req));
  }

  @Get('login-attempts/:userId')
  @Roles(...ADMINS)
  @ApiOperation({ summary: 'Recent login attempts for a user (tenant-scoped)' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  listForUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Query() query: LoginAttemptsQueryDto,
    @Req() req: Request,
  ) {
    return this.service.listForUser(sub(req), userId, query.limit ?? 20);
  }
}
