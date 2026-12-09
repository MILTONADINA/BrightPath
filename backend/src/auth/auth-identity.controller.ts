import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  Logger,
  InternalServerErrorException,
  ForbiddenException,
  ConflictException,
  HttpException,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { SkipRoles } from './skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SetUsernameDto } from './dto/auth.dto';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import {
  assertReauthSubject,
  findIdentityById,
  findIdentityByUsername,
  setIdentityUsername,
} from './auth-identity.helpers';
import { consumeFreshReauthProof } from './auth-reauth-proof.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { pgSqlState, PG_UNIQUE_VIOLATION } from '../common/pg-error.util';
import { rethrowLogged } from './auth-response-logging.helper';
import * as R from './dto/auth-identity-response.dto';
import * as C from './dto/auth-common-response.dto';

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
// SECURITY (R4-15): RolesGuard must be listed here (not a global APP_GUARD) so
// the fail-closed policy applies to the identity lookups below.
@UseGuards(SupabaseGuard, RolesGuard)
export class AuthIdentityController {
  private readonly logger = new Logger(AuthIdentityController.name);

  constructor(private readonly prisma: PrismaService) {}
  // Declared BEFORE @Get('identity/:userId') — else :userId swallows this path.
  @Get('identity/by-username')
  @ApiOperation({ summary: 'Get identity by username (own tenant only)' })
  @ProjectedResponse(R.ApiDtoErrorsIdentityByUsernameResponseDto)
  @SkipRoles()
  async getIdentityByUsername(
    @Request() req: AuthenticatedRequest,
    @Query('username') username: string,
  ) {
    const tenantId = req.user?.tenant_id;
    // Require a tenant context + non-empty username before touching the DB.
    if (!tenantId || typeof username !== 'string' || username.length === 0) {
      return null;
    }
    // INV-TRUTH-001: a failed lookup is distinct from a successful not-found.
    return findIdentityByUsername(
      this.prisma,
      tenantId,
      req.user.sub,
      username,
    ).catch(rethrowLogged(this.logger, 'getIdentityByUsername failed'));
  }

  @Get('identity/:userId')
  @ApiOperation({ summary: 'Get identity by user ID (own tenant only)' })
  @ProjectedResponse(R.ApiDtoErrorsIdentityResponseDto)
  @SkipRoles()
  async getIdentityById(
    @Request() req: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    const tenantId = req.user?.tenant_id;
    // Fail closed: no tenant context → refuse (never a cross-tenant query).
    if (!tenantId) return null;
    if (userId !== req.user.sub) {
      throw new ForbiddenException(
        'Identity lookup is limited to your account',
      );
    }
    // INV-TRUTH-001: a failed lookup is distinct from a successful not-found.
    return findIdentityById(this.prisma, tenantId, userId).catch(
      rethrowLogged(this.logger, 'getIdentityById failed'),
    );
  }

  @Post('identity/set-username')
  @ApiOperation({ summary: 'Set username for a user' })
  @ProjectedResponse(C.ApiDtoErrorsSuccessResponseDto, { created: true })
  // Self-only by construction (keys on req.user.sub); @SkipRoles is the policy.
  @SkipRoles()
  async setUsername(
    @Request() req: AuthenticatedRequest,
    @Body() data: SetUsernameDto,
  ) {
    // SECURITY: always keyed on the authenticated caller (req.user.sub), never a
    // client-supplied userId (that was an IDOR overwriting any user's username).
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    try {
      await setIdentityUsername(this.prisma, tenantId, userId, data.username);
      return { success: true };
    } catch (error) {
      // auth-11: the tenant username index rejects a duplicate; that is a
      // client conflict (409), not a server fault.
      if (pgSqlState(error) === PG_UNIQUE_VIOLATION) {
        throw new ConflictException('Username already taken');
      }
      this.logger.error(
        'setUsername failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to set username');
    }
  }

  @Post('identity/:userId/reauth')
  @ApiOperation({ summary: 'Record a fresh re-authentication for the caller' })
  @ProjectedResponse(C.ApiDtoErrorsSuccessMessageResponseDto, { created: true })
  @SkipRoles()
  async triggerReauth(
    @Request() req: AuthenticatedRequest,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    assertReauthSubject(req.user?.sub, userId);
    const tenantId = req.user?.tenant_id;
    if (!req.user?.sub || !tenantId) {
      return { success: false, message: 'Re-authentication required' };
    }
    try {
      await consumeFreshReauthProof(this.prisma, req.user, tenantId);
      return { success: true, message: 'Re-authentication recorded' };
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        'triggerReauth failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to record re-auth');
    }
  }
}
