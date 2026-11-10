import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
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
  ApiConflictState,
  ApiSchoolScopeNotFound,
} from '../common/decorators/api-student-scope-responses.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { BatchWithdrawEnrollmentDto } from './dto/batch-withdraw-enrollment.dto';
import { mutationIdentity } from './enrollment-mutation-identity';

// Batch withdraw, split out of EnrollmentsBulkController to keep that controller
// under the 150-line cap. The route, guards and actor attribution are unchanged.
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard, EnrollmentWriteScopeGuard)
export class EnrollmentsBatchWithdrawController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post('batch-withdraw')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Batch withdraw enrollments',
    // Pinned to the pre-split name: the released contract and generated
    // clients address this operation by id, so moving the route must not rename it.
    operationId: 'EnrollmentsBulkController_batchWithdraw',
  })
  @ApiResponse({
    status: 201,
    description: 'Batch withdrawal completed successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiConflictState()
  async batchWithdraw(
    @Req() req: Request,
    @Body() dto: BatchWithdrawEnrollmentDto,
  ) {
    const { tenant_id: tenantId, actorId } = mutationIdentity(req);
    return this.enrollmentsService.batchWithdraw(
      tenantId,
      dto.enrollmentIds,
      dto.reason,
      actorId,
      { effective_date: dto.effective_date, intent_id: dto.intent_id },
    );
  }
}
