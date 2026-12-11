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
import { PrismaService } from '../prisma/prisma.service';
import { AcademicCreateGradeLevelDto } from './dto/academic.dto';
import { createGrantedGradeLevel } from './academic-grade-level-create.helper';

/**
 * Grade level creation (BP-ACADEMIC-LEVEL-001). Admitted by the role-grant
 * store (OWNER-GRANT-001; the school administrator holds the capability),
 * never by a user_roles label. A published cohort names its level by an
 * active grade level of its school, so a first school needs this route.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-LEVEL-001')
export class AcademicGradeLevelCreateController {
  constructor(private readonly prisma: PrismaService) {}

  @Post('grade-levels')
  @ApiOperation({
    summary: 'Create a new grade level',
    // INV-CONTRACT-032: keep the released operationId (generated clients name methods from it)
    operationId: 'AcademicGradeLevelsController_createGradeLevel',
  })
  @ApiResponse({ status: 201, description: 'Grade level created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 403,
    description:
      'OPERATION.NOT_PERMITTED when the named school is not granted, or a tenant-wide level is not covered by every school',
  })
  createGradeLevel(
    @Body() data: AcademicCreateGradeLevelDto,
    @Req() req: SchoolCapabilityRequest,
  ) {
    return createGrantedGradeLevel(
      this.prisma,
      requestTenantId(req),
      requestRoleScope(req),
      data,
    );
  }
}
