import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SmsBudgetService } from './sms-budget.service';
import { SetSmsBudgetDto, SmsBudgetResponseDto } from './dto/sms-budget.dto';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';

/**
 * Operator-only SMS budget (features/feature-09 FR-017). Tenants are provisioned by
 * the operator, so only PLATFORM_ADMIN may write a budget version. School roles
 * are refused by the role guard and cannot raise their own budget.
 */
@ApiTags('SMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('sms/budget')
@UseGuards(SupabaseGuard, RolesGuard)
export class SmsBudgetController {
  constructor(private readonly budget: SmsBudgetService) {}

  @Get()
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Read the active SMS budget version' })
  @ApiOkResponse({ type: SmsBudgetResponseDto })
  @ApiNotFoundResponse({ description: 'SMS_BUDGET_NOT_CONFIGURED' })
  active(@Req() req: AuthenticatedRequest) {
    return this.budget.activeBudget(requireTenantId(req.user.tenant_id));
  }

  @Post()
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Append a new SMS budget version (operator only)' })
  @ApiOkResponse({ type: SmsBudgetResponseDto })
  set(@Body() dto: SetSmsBudgetDto, @Req() req: AuthenticatedRequest) {
    return this.budget.setBudget(
      requireTenantId(req.user.tenant_id),
      requireActorId(req.user.sub),
      dto,
    );
  }
}
