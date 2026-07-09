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
// SECURITY (R4-15): RolesGuard must be listed here (not a global APP_GUARD) so
// the fail-closed policy applies to the identity lookups below.
@UseGuards(SupabaseGuard, RolesGuard)
export class AuthIdentityController {
  private readonly logger = new Logger(AuthIdentityController.name);

  constructor(private readonly prisma: PrismaService) {}

  // Declared BEFORE @Get('identity/:userId') — else :userId swallows this path.
  @Get('identity/by-username')
  @ApiOperation({ summary: 'Get identity by username (own tenant only)' })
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
  @SkipRoles()
  async getIdentityById(
    @Request() req: AuthenticatedRequest,
    @Param('userId') userId: string,
  ) {
    const tenantId = req.user?.tenant_id;
    // Fail closed: no tenant context → refuse (never a cross-tenant query).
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
  // Self-only by construction (keys on req.user.sub); @SkipRoles is the policy.
  @SkipRoles()
  async setUsername(
    @Request() req: AuthenticatedRequest,
    @Body() data: SetUsernameDto,
  ) {
    // SECURITY: always keyed on the authenticated caller (req.user.sub), never a
    // client-supplied userId (that was an IDOR overwriting any user's username).
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';
    const canonicalUsername = data.username.toLowerCase();
    try {
      // user_identity has no unique index on user_id (only on
      // (tenant_id, canonical_username)), so `ON CONFLICT (user_id)` had no
      // arbiter → 42P10 → 500 on EVERY call. Upsert via UPDATE-else-INSERT.
      await this.prisma.$transaction(async (tx) => {
        const updated = await tx.$executeRaw`
          UPDATE user_identity SET username = ${data.username},
            canonical_username = ${canonicalUsername}, updated_at = NOW()
          WHERE user_id = ${userId}`;
        if (updated === 0) {
          await tx.$executeRaw`
            INSERT INTO user_identity (user_id, username, canonical_username, tenant_id, created_at)
            VALUES (${userId}, ${data.username}, ${canonicalUsername}, ${tenantId}, NOW())`;
        }
      });
      return { success: true };
    } catch (error) {
      this.logger.error(
        'setUsername failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to set username');
    }
  }

  @Post('identity/:userId/reauth')
  @ApiOperation({ summary: 'Record a fresh re-authentication for the caller' })
  // SECURITY (R4-25): MUST persist the timestamp (else the 15-min re-auth
  // window never holds). Target is ALWAYS the caller, never the path :userId.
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
