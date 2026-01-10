import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { AiService } from './ai.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

interface AuthenticatedRequest {
  user?: { sub?: string; tenant_id?: string };
}

@Controller('ai')
@UseGuards(SupabaseGuard, RolesGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // ============================================
  // Settings
  // ============================================

  @Get('settings')
  async getSettings(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.aiService.getSettings(tenantId);
  }

  @Get('settings/ensure')
  async ensureSettings(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.aiService.ensureSettings(tenantId);
  }

  @Patch('settings')
  async updateSettings(
    @Body() updates: Record<string, unknown>,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.aiService.updateSettings(tenantId, updates);
    return { success: true };
  }

  // ============================================
  // AI Invocations
  // ============================================

  @Post('suggest-message')
  suggestMessage(
    @Body()
    body: {
      context: string;
      recipientType: 'parent' | 'student' | 'staff';
      messageType: 'announcement' | 'reminder' | 'notification' | 'feedback';
    },
  ) {
    return this.aiService.suggestMessage(
      body.context,
      body.recipientType,
      body.messageType,
    );
  }

  @Post('generate-homework')
  generateHomework(
    @Body()
    body: {
      subject: string;
      topic: string;
      gradeLevel: string;
      difficulty: 'easy' | 'medium' | 'hard';
      questionCount?: number;
    },
  ) {
    return this.aiService.generateHomework(body);
  }

  @Post('translate')
  translate(
    @Body()
    body: {
      text: string;
      from: 'en' | 'fr' | 'sw';
      to: 'en' | 'fr' | 'sw';
    },
  ) {
    return this.aiService.translate(body.text, body.from, body.to);
  }
}
