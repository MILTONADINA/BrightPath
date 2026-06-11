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
import { PrismaService } from '../prisma/prisma.service';
import { SetUsernameDto } from './dto/auth.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthIdentityController {
  private readonly logger = new Logger(AuthIdentityController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get('identity/:userId')
  @ApiOperation({ summary: 'Get identity by user ID' })
  async getIdentityById(@Param('userId') userId: string) {
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ id: string; username: string }>
      >`
        SELECT id, username FROM user_identity WHERE user_id = ${userId} LIMIT 1
      `;
      return result?.[0] || null;
    } catch (error) {
      this.logger.error(
        'getIdentityById failed',
        (error as Error)?.message || error,
      );
      return null;
    }
  }

  @Get('identity/by-username')
  @ApiOperation({ summary: 'Get identity by username' })
  async getIdentityByUsername(@Query('username') username: string) {
    try {
      const result = await this.prisma.$queryRaw<
        Array<{ id: string; user_id: string; username: string }>
      >`
        SELECT id, user_id, username FROM user_identity WHERE username = ${username} LIMIT 1
      `;
      return result?.[0] || null;
    } catch (error) {
      this.logger.error(
        'getIdentityByUsername failed',
        (error as Error)?.message || error,
      );
      return null;
    }
  }

  @Post('identity/set-username')
  @ApiOperation({ summary: 'Set username for a user' })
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
  @ApiOperation({ summary: 'Trigger re-authentication for a user' })
  triggerReauth(@Param('userId') _userId: string) {
    return { success: true, message: 'Re-authentication required' };
  }
}
