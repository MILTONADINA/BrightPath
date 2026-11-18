import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { requireTenantId } from './grades-require-tenant.helper';
import { CreateStandingDecisionDto } from './dto/academic-standing-decision.dto';
import { AcademicStandingDecisionService } from './academic-standing-decision.service';
import {
  AcademicStandingDecisionResponseDto,
  AcademicStandingProjectionResponseDto,
} from './dto/academic-standing-response.dto';

/**
 * FR-023 / US-90.12: academic standing decisions (write by an authorized actor) and
 * the minimum standing projection read. Standing is never derived from a GPA.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicStandingDecisionController {
  constructor(private readonly decisions: AcademicStandingDecisionService) {}

  @Post('standing/decisions')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary:
      'Record a reasoned, appealable academic standing decision with notice and appeal deadline (idempotent)',
  })
  @ApiCreatedResponse({ type: AcademicStandingDecisionResponseDto })
  decide(
    @Body() dto: CreateStandingDecisionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AcademicStandingDecisionResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.decisions.decide(
      tenantId,
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
      dto,
    );
  }

  @Get('students/:studentId/standing')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
    UserRole.HOD,
    UserRole.TEACHER,
    UserRole.PARENT,
    UserRole.STUDENT,
  )
  @UseGuards(ParentChildGuard)
  @ApiOperation({
    summary:
      'Minimum standing projection of the latest decision (404 when none; never GPA-derived)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOkResponse({ type: AcademicStandingProjectionResponseDto })
  standing(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<AcademicStandingProjectionResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.decisions.latestProjection(
      tenantId,
      {
        userId: req.user.sub,
        roles: req.authorizedRoles ?? req.userRoles ?? [],
      },
      studentId,
    );
  }
}
