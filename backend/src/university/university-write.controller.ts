import {
  Body,
  Controller,
  GoneException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UniversityWriteService } from './university-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreateCourseOfferingDto,
  CreateProgramEnrollmentDto,
} from './dto/university-write.dto';
import { universityAuthorizationContext } from './university-authorization-context.helper';

const TERTIARY_WRITE_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
] as const;

/**
 * UniversityWriteController — tertiary write paths for the portal: create a
 * course offering and enroll a student into a degree program. Tenant/user are
 * always taken from the JWT subject (req.user.sub), never the client body.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard)
export class UniversityWriteController {
  constructor(private readonly service: UniversityWriteService) {}

  @Post('course-offerings')
  @UseGuards(RolesGuard)
  @Roles(...TERTIARY_WRITE_ROLES)
  @ApiOperation({ summary: 'Create a university course offering' })
  @ApiResponse({ status: 201, description: 'Course offering created' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createCourseOffering(
    @Body() dto: CreateCourseOfferingDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createCourseOffering(
      universityAuthorizationContext(req),
      dto,
    );
  }

  @Post('enrollments')
  @UseGuards({
    canActivate() {
      throw new GoneException(
        'Use Programme enrolments: POST /tertiary/enrolments with an accepted offer.',
      );
    },
  })
  @Roles(...TERTIARY_WRITE_ROLES)
  @ApiOperation({
    summary: 'Retired: use Programme enrolments with an accepted offer',
  })
  @ApiResponse({
    status: 410,
    description: 'Retired. Use POST /tertiary/enrolments.',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createEnrollment(
    @Body() dto: CreateProgramEnrollmentDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createEnrollment(
      universityAuthorizationContext(req),
      dto,
    );
  }
}
