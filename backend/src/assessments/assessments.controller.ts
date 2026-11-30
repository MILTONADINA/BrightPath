import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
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
import { AssessmentsService } from './assessments.service';
import { CreateAssessmentDto } from './dto/create-assessment.dto';
import { UpdateAssessmentDto } from './dto/update-assessment.dto';
import { UpdateAssessmentStatusDto } from './dto/update-assessment-status.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireTenantId } from '../common/require-tenant-id';
import { isImpersonatedRequest } from '../common/request-identity';
import {
  ApiAssessmentDeleteErrors,
  ApiAssessmentUpdateErrors,
} from './assessment-delete-responses.decorator';

@ApiTags('Assessments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Post()
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Create a new assessment' })
  @ApiResponse({ status: 201, description: 'Assessment created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Tenant not found for the caller' })
  create(
    @Body() createDto: CreateAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = req.user.sub;
    return this.assessmentsService.create(
      createDto,
      userId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Patch(':id')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Update an assessment' })
  @ApiResponse({ status: 200, description: 'Assessment updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  @ApiAssessmentUpdateErrors()
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.update(id, tenantId, updateDto, {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles,
      impersonated: isImpersonatedRequest(req),
    });
  }

  @Patch(':id/status')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Update assessment status' })
  @ApiResponse({
    status: 200,
    description: 'Assessment status updated successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid status' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  @ApiAssessmentUpdateErrors()
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAssessmentStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.updateStatus(id, tenantId, dto.status, {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles,
      impersonated: isImpersonatedRequest(req),
    });
  }

  @Delete(':id')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD, UserRole.EXAM_OFFICER)
  @ApiOperation({ summary: 'Delete an assessment' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  @ApiAssessmentDeleteErrors()
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.assessmentsService.delete(id, tenantId, {
      userId: req.user.sub,
      roles: req.authorizedRoles ?? req.userRoles,
    });
  }
}
