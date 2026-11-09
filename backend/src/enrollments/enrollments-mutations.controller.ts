import {
  Controller,
  Post,
  Patch,
  Delete,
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
  ApiSchoolScopeNotFound,
} from '../common/decorators/api-student-scope-responses.decorator';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreateEnrollmentDto } from './dto/create-enrollment.dto';
import { WithdrawEnrollmentDto } from './dto/withdraw-enrollment.dto';
import { EnrollmentsTransferEnrollmentDto } from './dto/transfer-enrollment.dto';
import { UpdateEnrollmentDto } from './dto/bulk-enroll.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { mutationIdentity } from './enrollment-mutation-identity';

@ApiTags('Enrollments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('enrollments')
@UseGuards(SupabaseGuard, RolesGuard, EnrollmentWriteScopeGuard)
export class EnrollmentsMutationsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a new enrollment' })
  @ApiResponse({ status: 201, description: 'Enrollment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiSchoolScopeNotFound('Referenced record')
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiConflictState()
  async create(@Body() body: CreateEnrollmentDto, @Req() req: Request) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.enrollmentsService.create({ ...body, tenant_id }, actorId);
  }

  @Patch(':id')
  // RBAC: the generic update mutates enrollment status
  // (withdrawn/completed/transferred), the same administrative state
  // transitions the dedicated withdraw/transfer/complete routes reserve for
  // ADMIN. Keep this ADMIN-only so a TEACHER cannot withdraw/complete/transfer
  // a student's enrollment via the generic PATCH.
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update an enrollment' })
  @ApiResponse({ status: 200, description: 'Enrollment updated successfully' })
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  @ApiConflictState()
  async update(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnrollmentDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.update(tenantId, id, dto);
  }

  @Post(':id/withdraw')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Withdraw an enrollment' })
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
    return this.enrollmentsService.withdraw(tenant_id, id, dto.reason, actorId);
  }

  @Post(':id/transfer')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Transfer an enrollment to another class' })
  @ApiResponse({ status: 201, description: 'Transfer completed successfully' })
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  @ApiConflictState()
  async transfer(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnrollmentsTransferEnrollmentDto,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.enrollmentsService.transfer(
      tenantId,
      id,
      dto.newClassSectionId,
      dto.newGradeLevelId,
    );
  }

  @Post(':id/complete')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Mark an enrollment as complete' })
  @ApiResponse({ status: 201, description: 'Enrollment marked as complete' })
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  @ApiConflictState()
  async complete(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.enrollmentsService.complete(tenant_id, id, actorId);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an enrollment' })
  @ApiResponse({ status: 200, description: 'Enrollment deleted successfully' })
  @ApiBadRequestUnauthorized()
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Enrollment not found' })
  async delete(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const { tenant_id, actorId } = mutationIdentity(req);
    return this.enrollmentsService.delete(tenant_id, id, actorId);
  }
}
