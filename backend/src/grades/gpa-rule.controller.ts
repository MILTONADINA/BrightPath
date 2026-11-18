import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { ActivateGpaRuleDto } from './dto/gpa-rule.dto';
import { GpaRuleService } from './gpa-rule.service';
import {
  GpaRuleCurrentResponseDto,
  GpaRuleVersionRowResponseDto,
} from './dto/gpa-rule-response.dto';

/**
 * FR-008 / US-90.4: a GPA rule is activated only when every treatment element is
 * stated, and the rule in force is read only when it is complete.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/gpa-rules')
@UseGuards(SupabaseGuard, RolesGuard)
export class GpaRuleController {
  constructor(private readonly rules: GpaRuleService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Activate a new GPA rule version; refused (422, names missing elements) unless every treatment element is stated',
  })
  @ApiCreatedResponse({ type: GpaRuleVersionRowResponseDto })
  activateRule(
    @Body() dto: ActivateGpaRuleDto,
    @Req() req: RoleScopedRequest,
  ): Promise<GpaRuleVersionRowResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.rules.activateRuleVersion(tenantId, req.user.sub, dto);
  }

  @Get('current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Read the GPA rule in force; refused (422, coded) when none is configured or it is incomplete',
  })
  @ApiOkResponse({ type: GpaRuleCurrentResponseDto })
  currentRule(
    @Req() req: RoleScopedRequest,
  ): Promise<GpaRuleCurrentResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.rules.getCurrentRule(tenantId);
  }
}
