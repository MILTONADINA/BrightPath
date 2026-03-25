import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AiService } from './ai.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  UpdateAiSettingsDto,
  SuggestMessageDto,
  GenerateHomeworkDto,
  TranslateTextDto,
} from './dto/ai.dto';

interface AuthenticatedRequest {
  user?: { sub?: string; tenant_id?: string };
}

@ApiTags('AI')
@ApiBearerAuth('supabase-jwt')
@Controller('ai')
@UseGuards(SupabaseGuard, RolesGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  // ============================================
  // Settings
  // ============================================

  @Get('settings')
  @ApiOperation({ summary: 'Get AI settings for current tenant' })
  async getSettings(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.aiService.getSettings(tenantId);
  }

  @Get('settings/ensure')
  @ApiOperation({ summary: 'Ensure AI settings exist for current tenant' })
  async ensureSettings(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.aiService.ensureSettings(tenantId);
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update AI settings' })
  async updateSettings(
    @Body() updates: UpdateAiSettingsDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.aiService.updateSettings(tenantId, updates as any);
    return { success: true };
  }

  // ============================================
  // AI Invocations
  // ============================================

  @Post('suggest-message')
  @ApiOperation({ summary: 'Generate an AI-suggested message' })
  suggestMessage(@Body() body: SuggestMessageDto) {
    return this.aiService.suggestMessage(
      body.context,
      body.recipientType,
      body.messageType,
    );
  }

  @Post('generate-homework')
  @ApiOperation({ summary: 'Generate AI-powered homework' })
  generateHomework(@Body() body: GenerateHomeworkDto) {
    return this.aiService.generateHomework(body);
  }

  @Post('translate')
  @ApiOperation({ summary: 'Translate text between languages' })
  translate(@Body() body: TranslateTextDto) {
    return this.aiService.translate(body.text, body.from, body.to);
  }
}
