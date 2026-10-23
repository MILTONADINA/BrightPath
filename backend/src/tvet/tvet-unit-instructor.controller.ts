import {
  Controller,
  Post,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { TvetUnitInstructorService } from './tvet-unit-instructor.service';
import { AssignCompetencyInstructorDto } from './dto/assign-competency-instructor.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  tvetOrganizationCaller,
  TvetOrganizationRequest,
} from './tvet-organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';

/**
 * TvetUnitInstructorController — assign instructors to TVET competency units.
 * Tenant is resolved from the JWT, never from the request.
 */
@ApiTags('TVET')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('tvet/competency-units')
@UseGuards(SupabaseGuard, RolesGuard)
export class TvetUnitInstructorController {
  constructor(private readonly service: TvetUnitInstructorService) {}

  @Post('assign')
  @HttpCode(HttpStatus.CREATED)
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TVET_PRINCIPAL,
    UserRole.TVET_DEPUTY,
    UserRole.HOD,
    UserRole.HOD_TVET,
  )
  @ApiOperation({ summary: 'Assign an instructor to a competency unit' })
  @ApiResponse({ status: 201, description: 'Instructor assigned' })
  @ApiResponse({ status: 404, description: 'Unit or instructor not found' })
  assign(
    @Body() dto: AssignCompetencyInstructorDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.assign(
      dto,
      requireActorId(req.user?.sub),
      tvetOrganizationCaller(
        req as AuthenticatedRequest & TvetOrganizationRequest,
      ),
    );
  }
}
