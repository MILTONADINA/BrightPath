import {
  Controller,
  Patch,
  Body,
  UseGuards,
  Request,
  Logger,
  ForbiddenException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SkipSubscription } from '../common/decorators/skip-subscription.decorator';
import { SupabaseGuard } from './supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateSessionSettingsDto } from './dto/auth.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Session-settings write, split from AuthController to keep that file under the
 * backend controller line limit (audit F-034). Same @Controller('auth') prefix
 * + guards, so the PATCH /auth/session-settings route is unchanged.
 */
@ApiTags('Auth')
@ApiBearerAuth('supabase-jwt')
@Controller('auth')
@SkipSubscription()
@UseGuards(SupabaseGuard)
export class AuthSessionController {
  private readonly logger = new Logger(AuthSessionController.name);
  constructor(private readonly prisma: PrismaService) {}

  @Patch('session-settings')
  @ApiOperation({ summary: 'Update session settings for tenant' })
  async updateSessionSettings(
    @Request() req: AuthenticatedRequest,
    @Body() data: UpdateSessionSettingsDto,
  ) {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';
    try {
      const profile = await this.prisma.profiles.findUnique({
        where: { id: userId },
        select: { tenant_id: true },
      });
      if (!profile || profile.tenant_id !== tenantId) {
        throw new ForbiddenException(
          'Tenant mismatch: cannot update session settings for a different tenant',
        );
      }
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      // SG-29/BDB-12/F-035: a failed tenant lookup is a genuine 500.
      this.logger.error(
        'updateSessionSettings tenant check failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException('Failed to validate tenant');
    }
    try {
      await this.prisma.$executeRaw`
        INSERT INTO tenant_settings (tenant_id, key, value, updated_at)
        VALUES (${tenantId}, 'session_settings', ${JSON.stringify(data)}::jsonb, NOW())
        ON CONFLICT (tenant_id, key)
        DO UPDATE SET value = ${JSON.stringify(data)}::jsonb, updated_at = NOW()
      `;
      return { success: true, settings: data };
    } catch (error) {
      // SG-29/BDB-12/F-035: a failed settings write is a genuine 500.
      this.logger.error(
        'updateSessionSettings failed',
        (error as Error)?.message || error,
      );
      throw new InternalServerErrorException(
        'Failed to update session settings',
      );
    }
  }
}
