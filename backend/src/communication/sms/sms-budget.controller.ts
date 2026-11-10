import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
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

/**
 * Operator-only SMS budget (features/feature-09 FR-017). Tenants are provisioned by
 * the operator (BP-TENANT-PROVISION-001), so only PLATFORM_ADMIN may read or write a
 * tenant's budget. The target tenant comes from the route and is validated by the
 * service; school roles are refused by the role guard and cannot raise their own budget.
 */
@ApiTags('SMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('sms/budget/tenants/:tenantId')
@UseGuards(SupabaseGuard, RolesGuard)
export class SmsBudgetController {
  constructor(private readonly budget: SmsBudgetService) {}

  @Get()
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Read the SMS budget version covering now' })
  @ApiOkResponse({ type: SmsBudgetResponseDto })
  @ApiNotFoundResponse({ description: 'SMS_BUDGET_NOT_CONFIGURED' })
  active(@Param('tenantId', ParseUUIDPipe) tenantId: string) {
    return this.budget.activeBudget(tenantId);
  }

  @Post()
  @Roles(UserRole.PLATFORM_ADMIN)
  @ApiOperation({ summary: 'Append a new SMS budget version (operator only)' })
  @ApiOkResponse({ type: SmsBudgetResponseDto })
  set(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: SetSmsBudgetDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.budget.setBudget(tenantId, requireActorId(req.user.sub), dto);
  }
}
