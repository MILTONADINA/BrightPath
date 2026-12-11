import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import { requestRoleScope, requestTenantId } from '../common/request-identity';
import { ClassesService } from './classes.service';
import { CreateClassDto } from './dto/create-class.dto';

/**
 * Class creation (BP-ACADEMIC-COHORT-001, the class-group capability).
 * Admitted by the role-grant store (OWNER-GRANT-001; the school administrator
 * holds it), never by a user_roles label (CLAUDE.md rule 10, INV-AUTHZ-046).
 * The class is the record attendance, timetable and report cards read for
 * who is in a class, so a first school creates it here (delegated decision
 * 2026-12-11, see the PR). createScopedClass refuses a body organization_id
 * outside the granted schools.
 */
@ApiTags('Classes')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('classes')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-COHORT-001')
export class ClassCreateController {
  constructor(private readonly classesService: ClassesService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a new class',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'ClassesController_create',
  })
  @ApiResponse({ status: 201, description: 'Class created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  create(@Req() req: SchoolCapabilityRequest, @Body() data: CreateClassDto) {
    // tenant_id is the caller's session tenant, never a body-supplied value.
    return this.classesService.create(
      { ...data, tenant_id: requestTenantId(req) },
      requestRoleScope(req),
    );
  }
}
