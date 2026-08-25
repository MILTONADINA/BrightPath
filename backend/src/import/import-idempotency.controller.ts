import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ImportIdempotencyService } from './import-idempotency.service';
import {
  CheckStaffQueryDto,
  CheckStudentQueryDto,
} from './dto/import-idempotency.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const IMPORT_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.REGISTRAR,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** Natural-key existence checks that keep bulk imports idempotent. */
@ApiTags('Imports')
@ApiBearerAuth('supabase-jwt')
@Controller('import')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...IMPORT_ROLES)
export class ImportIdempotencyController {
  constructor(private readonly service: ImportIdempotencyService) {}

  @Get('check-staff')
  @ApiOperation({
    summary:
      'Check if a staff member already exists (email or employee number)',
  })
  checkStaff(
    @Query() query: CheckStaffQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.checkStaff(
      req.user.sub,
      query.email,
      query.employeeNumber,
      req.organizationScope,
    );
  }

  @Get('check-student')
  @ApiOperation({
    summary: 'Check if a student already exists (admission number)',
  })
  checkStudent(
    @Query() query: CheckStudentQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.checkStudent(
      req.user.sub,
      query.admissionNumber,
      req.organizationScope,
    );
  }
}
