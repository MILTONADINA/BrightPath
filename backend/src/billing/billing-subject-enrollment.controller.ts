import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { BillingSubjectEnrollmentService } from './billing-subject-enrollment.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AutoEnrollCoreDto } from './dto/auto-enroll-core.dto';
import { requireActorId } from '../common/require-actor-id';

/**
 * Auto-enroll a student into the tenant's core subjects. Used by academic
 * admins / teachers; tenant_id always from the JWT.
 */
@ApiTags('Students')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('students')
@UseGuards(SupabaseGuard, RolesGuard)
export class BillingSubjectEnrollmentController {
  constructor(private readonly svc: BillingSubjectEnrollmentService) {}

  @Post(':studentId/auto-enroll-core')
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.EXAM_OFFICER,
    UserRole.CLASS_TEACHER,
    UserRole.TEACHER,
  )
  @ApiOperation({ summary: 'Auto-enroll a student into all core subjects' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  autoEnrollCore(
    @Req() req: RoleScopedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() _dto: AutoEnrollCoreDto,
  ) {
    return this.svc.autoEnrollCore(
      requireActorId(req.user?.sub),
      studentId,
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
    );
  }
}
