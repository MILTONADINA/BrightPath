import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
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
   * Log errors from frontend
   */
  @ApiOperation({ summary: 'Log client-side error' })
  @ApiResponse({ status: 201, description: 'Log client-side error' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @Post('errors')
  @ApiOperation({ summary: 'Log an error from the frontend' })
  async logError(
    @Request() req: AuthenticatedRequest,
    @Body() data: LogErrorDto,
  ) {
    const userId = req.user.sub;
    const tenantId = req.user.tenant_id || '';

    try {
      // Use raw SQL for flexibility with schema
      await this.prisma.$executeRaw`
        INSERT INTO error_logs (user_id, tenant_id, message, stack_trace, severity, context, created_at)
        VALUES (${userId}, ${tenantId}, ${data.message}, ${data.stack || null}, ${data.severity || 'error'}, ${JSON.stringify(data.context || {})}::jsonb, NOW())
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
  @ApiOperation({ summary: 'Log debug info from the frontend' })
  logDebug(
    @Request() req: AuthenticatedRequest,
    @Body() data: LogDebugDto,
  ) {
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
