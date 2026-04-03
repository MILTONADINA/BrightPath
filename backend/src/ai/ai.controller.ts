import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { AiService, AISettings } from './ai.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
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

  @ApiOperation({ summary: 'Get AI settings for this school' })
  @ApiResponse({ status: 200, description: 'Get AI settings for this school' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('settings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get AI settings for current tenant' })
  @ApiResponse({ status: 200, description: 'AI settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getSettings(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.aiService.getSettings(tenantId);
  }

  @Get('settings/ensure')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Ensure AI settings exist for current tenant' })
  @ApiResponse({ status: 200, description: 'AI settings ensured and returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async ensureSettings(@Request() req: AuthenticatedRequest) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.aiService.ensureSettings(tenantId);
  }

  @Patch('settings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update AI settings' })
  @ApiResponse({ status: 200, description: 'AI settings updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async updateSettings(
    @Body() updates: UpdateAiSettingsDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.aiService.updateSettings(tenantId, updates as Partial<AISettings>);
    return { success: true };
  }

  // ============================================
  // AI Invocations
  // ============================================

  @Post('suggest-message')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Generate an AI-suggested message' })
  @ApiResponse({ status: 201, description: 'Message suggestion generated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  suggestMessage(@Body() body: SuggestMessageDto) {
    return this.aiService.suggestMessage(
      body.context,
      body.recipientType,
      body.messageType,
    );
  }

  @Post('generate-homework')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Generate AI-powered homework' })
  @ApiResponse({ status: 201, description: 'Homework generated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  generateHomework(@Body() body: GenerateHomeworkDto) {
    return this.aiService.generateHomework(body);
  }

  @Post('translate')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Translate text between languages' })
  @ApiResponse({ status: 201, description: 'Text translated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  translate(@Body() body: TranslateTextDto) {
    return this.aiService.translate(body.text, body.from, body.to);
  }
}
