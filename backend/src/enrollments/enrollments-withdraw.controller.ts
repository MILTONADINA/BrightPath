import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { EnrollmentsService } from './enrollments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { EnrollmentWriteScopeGuard } from './enrollment-write-scope.guard';
import {
  ApiBadRequestUnauthorized,
  ApiConflictState,
} from '../common/decorators/api-student-scope-responses.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import { mutationIdentity } from './enrollment-mutation-identity';
import { bindWithdrawIntentToKey } from './enrollment-withdraw-intent.helper';

// Single withdraw, split out of EnrollmentsMutationsController to keep that
// controller under the 150-line cap (same precedent as the batch withdraw
// controller). The route, guards and RBAC are unchanged.
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard, EnrollmentWriteScopeGuard)
export class EnrollmentsWithdrawController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post(':id/withdraw')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Withdraw an enrollment',
    // Pinned to the pre-split name: the released contract and generated
    // clients address this operation by id, so moving the route must not rename it.
    operationId: 'EnrollmentsMutationsController_withdraw',
  })
  @ApiResponse({
    status: 201,
    description: 'Enrollment withdrawn successfully',
  })
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  @ApiConflictState()
  async withdraw(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: WithdrawEnrollmentDto,
  ) {
    const { tenant_id, actorId } = mutationIdentity(req);
    bindWithdrawIntentToKey(req, dto.intent_id);
    return this.enrollmentsService.withdraw(tenant_id, id, dto, actorId);
  }
}
