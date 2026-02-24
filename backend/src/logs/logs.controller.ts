import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Logger,
} from '@nestjs/common';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedRequest extends Request {
  user: { sub: string; tenant_id?: string };
}

/**
 * Logs Controller
 * Handles error and debug logging from frontend
 */
@Controller('logs')
@UseGuards(SupabaseGuard)
export class LogsController {
  private readonly logger = new Logger(LogsController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Log errors from frontend
   */
  @Post('errors')
  async logError(
    @Request() req: AuthenticatedRequest,
    @Body()
    data: {
      message: string;
      stack?: string;
      severity?: string;
      context?: Record<string, unknown>;
    },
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
   * Log debug info from frontend
   */
  @Post('debug')
  logDebug(
    @Request() _req: AuthenticatedRequest,
    @Body()
    _data: {
      message: string;
      level?: string;
      context?: Record<string, unknown>;
    },
  ) {
    // Debug logs are not persisted by default in production
    return { success: true };
  }
}
