import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AcademicEnrollmentCreateService } from './academic-enrollment-create.service';
import { AcademicCreateEnrollmentDto } from './dto/create-enrollment.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.DEPUTY_PRINCIPAL,
  UserRole.REGISTRAR,
] as const;

/** Creates the initial class-placement row for a student. */
@ApiTags('Academic Enrollment')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/enrollment')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicEnrollmentCreateController {
  constructor(private readonly service: AcademicEnrollmentCreateService) {}

  @Post()
  @Roles(...WRITE_ROLES)
  @ApiOperation({ summary: 'Create an initial class-placement enrollment' })
  create(
    @Body() dto: AcademicCreateEnrollmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.create(req.user.sub, dto);
  }
}
