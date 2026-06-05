import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { LogErrorDto, LogDebugDto } from './dto/logs.dto';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Logs Controller
 * Handles error and debug logging from frontend
 */
@ApiTags('Logs')
@ApiBearerAuth('supabase-jwt')
@Controller('logs')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
export class LogsController {
  private readonly logger = new Logger(LogsController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Log errors from the frontend. Any authenticated user's client can crash, so
   * this is @SkipRoles (auth still required) rather than admin-only. tenant_id /
   * user_id are taken from the JWT, never the body.
   */
  @Post('errors')
  @SkipRoles()
  @ApiOperation({ summary: 'Log an error from the frontend' })
  async logError(
    @Request() req: AuthenticatedRequest,
    @Body() data: LogErrorDto,
  ) {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';
    const stack = data.stack_trace ?? data.stack ?? null;
    const meta = data.metadata ?? data.context ?? {};
    const metaSeverity =
      typeof (meta as { severity?: unknown }).severity === 'string'
        ? (meta as { severity: string }).severity
        : undefined;
    const severity = data.severity ?? metaSeverity ?? 'error';
    const errorCode = data.error_type ?? null;

    // tenant_id is NOT NULL (uuid) — without one we cannot persist; degrade
    // gracefully to a console log so the client request still succeeds.
    if (!tenantId) {
      this.logger.error(`[frontend] ${data.message}`);
      return { success: true, note: 'No tenant context; logged to console' };
    }

    try {
      await this.prisma.$executeRaw`
        INSERT INTO error_logs (user_id, tenant_id, error_message, error_stack, error_code, severity, context, created_at, updated_at)
        VALUES (${userId}::uuid, ${tenantId}::uuid, ${data.message}, ${stack}, ${errorCode}, ${severity}, ${JSON.stringify(meta)}::jsonb, NOW(), NOW())
      `;
      return { success: true };
    } catch {
      // Fallback: just log to console if DB fails
      this.logger.error('Error logging failed:', data.message);
      return { success: true, note: 'Logged to console' };
    }
  }

  /**
   * Log debug info from frontend.
   * Writes to NestJS Logger (stdout/stderr) for observability.
   * Not persisted to DB to avoid noise — use structured logging aggregator in production.
   */
  @Post('debug')
  @SkipRoles()
  @ApiOperation({ summary: 'Log debug info from the frontend' })
  logDebug(@Request() req: AuthenticatedRequest, @Body() data: LogDebugDto) {
    const userId = req.user.sub;
    const level = data.level || 'debug';

    if (level === 'warn') {
      this.logger.warn(`[frontend:${userId}] ${data.message}`, data.context);
    } else {
      this.logger.debug(`[frontend:${userId}] ${data.message}`, data.context);
    }

    return { success: true };
  }
}
