import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceFeeReminderTriggerService } from './finance-fee-reminder-trigger.service';
import { TriggerFeeRemindersDto } from './dto/trigger-fee-reminders.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantWideBillingAuthority } from './billing-tenant-wide.guard';
import { requireActorId } from '../common/require-actor-id';

const FIN_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/fee-reminders')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceFeeReminderTriggerController {
  constructor(private readonly service: FinanceFeeReminderTriggerService) {}

  private sub(req: RoleScopedRequest): string {
    requireTenantWideBillingAuthority(req);
    return requireActorId(req.user?.sub);
  }

  @Post('trigger')
  // Dispatch is idempotent-style bookkeeping, creates no addressable resource.
  @HttpCode(HttpStatus.OK)
  @Roles(...FIN_ROLES)
  @ApiOperation({
    summary: 'Dispatch fee reminders for a rule (or all active rules)',
  })
  trigger(@Req() req: RoleScopedRequest, @Body() dto: TriggerFeeRemindersDto) {
    return this.service.trigger(this.sub(req), dto.ruleId);
  }
}
