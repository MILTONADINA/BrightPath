import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { Public } from '../auth/public.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { LogErrorDto, LogDebugDto } from './dto/logs.dto';
import {
  scrubLogText,
  scrubLogTextOrNull,
  scrubLogValue,
} from '../common/log-redaction.util';

interface AuthenticatedRequest extends Request {
  // `user` is absent for @Public (unauthenticated) error reports.
  user?: { sub?: string; tenant_id?: string };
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
   * Log errors from the frontend. Any client can crash — including BEFORE login
   * (login/signup/reset screens) — so this is @Public: auth is optional. When a
   * valid JWT is present we derive tenant_id / user_id from it (never the body);
   * for an unauthenticated report both are null and the handler degrades to a
   * console log. Rate-limited to blunt anonymous abuse.
   */
  @Post('errors')
  @Public()
  @SkipRoles()
  @Throttle({ short: { limit: 30, ttl: 60000 } })
  @ApiOperation({ summary: 'Log an error from the frontend (auth optional)' })
  @ApiResponse({ status: 201, description: 'Error report accepted' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 429, description: 'Too many requests' })
  async logError(
    @Request() req: AuthenticatedRequest,
    @Body() data: LogErrorDto,
  ) {
    const userId = req.user?.sub ?? null;
    const tenantId = req.user?.tenant_id;
    // INV-SEC-056: every text field is redacted before it reaches the logger or error_logs.
    const message = scrubLogText(data.message);
    const stack = scrubLogTextOrNull(data.stack_trace ?? data.stack);
    const meta = scrubLogValue(data.metadata ?? data.context ?? {});
    const metaSeverity =
      typeof (meta as { severity?: unknown }).severity === 'string'
        ? (meta as { severity: string }).severity
        : undefined;
    const severity = scrubLogText(data.severity ?? metaSeverity ?? 'error');
    const errorCode = scrubLogTextOrNull(data.error_type);

    // tenant_id is NOT NULL (uuid) — without one we cannot persist; degrade
    // gracefully to a console log so the client request still succeeds.
    if (!tenantId) {
      this.logger.error(`[frontend] ${message}`);
      return { success: true, note: 'No tenant context; logged to console' };
    }

    try {
      await this.prisma.$executeRaw`
        INSERT INTO error_logs (user_id, tenant_id, error_message, error_stack, error_code, severity, context, created_at, updated_at)
        VALUES (${userId}::uuid, ${tenantId}::uuid, ${message}, ${stack}, ${errorCode}, ${severity}, ${JSON.stringify(meta)}::jsonb, NOW(), NOW())
      `;
      return { success: true };
    } catch {
      this.logger.error('Error logging failed:', message);
      throw new ServiceUnavailableException({
        code: 'ERROR_LOG_PERSISTENCE_FAILED',
        message: 'Error report could not be persisted',
      });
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
    const userId = req.user?.sub ?? 'anon';
    const level = data.level || 'debug';
    // INV-SEC-056: stdout is a log-like store, so the debug path gets the same redaction as logError.
    const message = `[frontend:${userId}] ${scrubLogText(data.message)}`;
    const context = scrubLogValue(data.context);

    if (level === 'warn') {
      this.logger.warn(message, context);
    } else if (level === 'info') {
      this.logger.log(message, context);
    } else {
      this.logger.debug(message, context);
    }

    return { success: true };
  }
}
