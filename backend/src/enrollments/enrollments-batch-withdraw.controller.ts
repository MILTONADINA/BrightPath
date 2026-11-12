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
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

// Batch withdraw, split out of EnrollmentsBulkController to keep that controller
// under the 150-line cap. The route, guards and actor attribution are unchanged.
@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard, EnrollmentWriteScopeGuard)
export class EnrollmentsBatchWithdrawController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {
    void this.enrollmentsService;
  }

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
  batchWithdraw(
    @Req() req: Request,
    @Body() dto: BatchWithdrawEnrollmentDto,
  ): Promise<never> {
    // Feature 14: one enrolment per withdrawal transition. Batch withdraw is
    // not part of BP-PROGRESSION-WITHDRAW-001 and is denied at the server
    // before any domain read until a profile applies the per-enrolment
    // contract to every item (O-53-4 registered disabled response).
    void req;
    void dto;
    // Rejected (not thrown synchronously) so callers awaiting the handler see
    // one uniform promise contract.
    return Promise.reject(
      new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'Operation is not enabled',
      ),
    );
  }
}
