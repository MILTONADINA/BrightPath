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
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { RolesGuard } from './roles.guard';
import { SkipRoles } from './skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SetUsernameDto } from './dto/auth.dto';
import {
  findIdentityById,
  findIdentityByUsername,
  recordReauth,
} from './auth-identity.helpers';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
// SECURITY (R4-15): RolesGuard must be listed here (it is not a global
// APP_GUARD) so the fail-closed policy applies and the identity lookups below
// are no longer auth-only cross-tenant enumeration of user_id<->username.
@UseGuards(SupabaseGuard, RolesGuard)
export class AuthIdentityController {
  private readonly logger = new Logger(AuthIdentityController.name);

  constructor(private readonly prisma: PrismaService) {}

  // BEFORE @Get('identity/:userId') — else the param route swallows this path.
  @Get('identity/by-username')
  @ApiOperation({ summary: 'Get identity by username (own tenant only)' })
  @SkipRoles()
  async getIdentityByUsername(
    @Request() req: AuthenticatedRequest,
    @Query('username') username: string,
  ) {
    const tenantId = req.user?.tenant_id;
    // Validate the raw query param and require a tenant context. An omitted
    // username previously reached the DB; now it returns null instead.
    if (!tenantId || typeof username !== 'string' || username.length === 0) {
      return null;
    }
    try {
      return await findIdentityByUsername(this.prisma, tenantId, username);
    } catch (error) {
      this.logger.error(
        'getIdentityByUsername failed',
        (error as Error)?.message || error,
      );
      return null;
    }
  }

  @Get('identity/:userId')
  @ApiOperation({ summary: 'Get identity by user ID (own tenant only)' })
  // @SkipRoles: own-tenant scoped (helper scopes to req.user.tenant_id).
  @SkipRoles()
  async getIdentityById(
    @Request() req: AuthenticatedRequest,
    @Param('userId') userId: string,
  ) {
    const tenantId = req.user?.tenant_id;
    // Fail closed: without a tenant context we cannot scope the lookup, so we
    // refuse rather than fall back to a cross-tenant query.
    if (!tenantId) return null;
    try {
      return await findIdentityById(this.prisma, tenantId, userId);
    } catch (error) {
      this.logger.error(
        'getIdentityById failed',
        (error as Error)?.message || error,
      );
      return null;
    }
  }

  @Post('identity/set-username')
  @ApiOperation({ summary: 'Set username for a user' })
  // Self-only by construction (keys on req.user.sub); no role gate needed, but
  // RolesGuard now requires an explicit policy decorator on every route.
  @SkipRoles()
  async setUsername(
    @Request() req: AuthenticatedRequest,
    @Body() data: SetUsernameDto,
  ) {
    // SECURITY: the username is ALWAYS set for the authenticated caller. Never
    // honor a client-supplied userId — doing so was an IDOR that let any user
    // overwrite ANY other user's login username (the INSERT ... ON CONFLICT
    // (user_id) DO UPDATE keys on user_id).
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';
    const canonicalUsername = data.username.toLowerCase();
    try {
      await this.prisma.$executeRaw`
        INSERT INTO user_identity (user_id, username, canonical_username, tenant_id, created_at)
        VALUES (${userId}, ${data.username}, ${canonicalUsername}, ${tenantId}, NOW())
        ON CONFLICT (user_id) DO UPDATE SET username = ${data.username}, canonical_username = ${canonicalUsername}
      `;
      return { success: true };
    } catch (error) {
      // SG-29/BDB-12/F-035: a failed username write is a genuine 500.
      this.logger.error(
        'setUsername failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to set username');
    }
  }

  @Post('identity/:userId/reauth')
  @ApiOperation({ summary: 'Record a fresh re-authentication for the caller' })
  // SECURITY (R4-25): this MUST persist the timestamp, else the "verified for
  // 15 min" control never holds server-side and isReauthRequired() is always
  // true. Target is ALWAYS the caller (req.user.sub), never the path :userId.
  @SkipRoles()
  async triggerReauth(
    @Request() req: AuthenticatedRequest,
    @Param('userId') _userId: string,
  ) {
    const userId = req.user?.sub;
    const tenantId = req.user?.tenant_id;
    if (!userId || !tenantId) {
      return { success: false, message: 'Re-authentication required' };
    }
    try {
      await recordReauth(this.prisma, tenantId, userId);
      return { success: true, message: 'Re-authentication recorded' };
    } catch (error) {
      this.logger.error(
        'triggerReauth failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to record re-auth');
    }
  }
}
