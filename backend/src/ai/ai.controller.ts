import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  UseGuards,
  Request,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AiService } from './ai.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  FeatureEntitlementGuard,
  RequireEntitlement,
} from '../entitlements/feature-entitlement.guard';
import { QuotaCounterKey } from '../entitlements/quota-counter-key';
import {
  UpdateAiSettingsDto,
  SuggestMessageDto,
  GenerateHomeworkDto,
  TranslateTextDto,
} from './dto/ai.dto';
import { requireTenantId } from '../common/require-tenant-id';

@ApiTags('AI')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('ai')
@UseGuards(SupabaseGuard, RolesGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Get('settings')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get AI settings for current tenant' })
  @ApiResponse({ status: 200, description: 'AI settings returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getSettings(@Request() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.aiService.getSettings(tenantId);
  }

  @Get('settings/ensure')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Ensure AI settings exist for current tenant' })
  @ApiResponse({ status: 200, description: 'AI settings ensured and returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async ensureSettings(@Request() req: RoleScopedRequest) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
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
    @Request() req: RoleScopedRequest,
  ) {
    assertTenantWideOrganizationScope(req.organizationScope);
    const tenantId = requireTenantId(req.user?.tenant_id);
    await this.aiService.updateSettings(tenantId, updates);
    return { success: true };
  }

  @Post('suggest-message')
  // Paid Anthropic call — cap at 20/min per caller so a TEACHER-role user
  // cannot run up unbounded provider cost. Overrides the named `long` (60s)
  // throttler bucket configured in app.module.ts.
  @Throttle({ long: { ttl: 60000, limit: 20 } })
  @UseGuards(FeatureEntitlementGuard)
  @RequireEntitlement(QuotaCounterKey.AI_MESSAGES)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Generate an AI-suggested message' })
  @ApiResponse({ status: 201, description: 'Message suggestion generated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  suggestMessage(
    @Body() body: SuggestMessageDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.aiService.suggestMessage(
      requireTenantId(req.user?.tenant_id),
      body.context,
      body.recipientType,
      body.messageType,
    );
  }

  @Post('generate-homework')
  // Paid Anthropic call — cap at 20/min per caller (see suggest-message).
  @Throttle({ long: { ttl: 60000, limit: 20 } })
  @UseGuards(FeatureEntitlementGuard)
  @RequireEntitlement(QuotaCounterKey.AI_HOMEWORK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Generate AI-powered homework' })
  @ApiResponse({ status: 201, description: 'Homework generated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  generateHomework(
    @Body() body: GenerateHomeworkDto,
    @Request() req: RoleScopedRequest,
  ) {
    return this.aiService.generateHomework(
      requireTenantId(req.user?.tenant_id),
      body,
    );
  }

  @Post('translate')
  // Paid Anthropic call — cap at 20/min per caller (see suggest-message).
  @Throttle({ long: { ttl: 60000, limit: 20 } })
  @UseGuards(FeatureEntitlementGuard)
  @RequireEntitlement(QuotaCounterKey.AI_TRANSLATIONS)
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.HOD)
  @ApiOperation({ summary: 'Translate text between languages' })
  @ApiResponse({ status: 201, description: 'Text translated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  translate(@Body() body: TranslateTextDto, @Request() req: RoleScopedRequest) {
    return this.aiService.translate(
      requireTenantId(req.user?.tenant_id),
      body.text,
      body.from,
      body.to,
    );
  }
}
