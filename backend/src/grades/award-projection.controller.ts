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
import {
  ActivateAwardRuleDto,
  PublishAwardProjectionDto,
} from './dto/award-projection.dto';
import { AwardProjectionService } from './award-projection.service';
import {
  AwardProjectionResponseDto,
  AwardRuleVersionResponseDto,
} from './dto/award-projection-response.dto';

/**
 * FR-021 / US-90.11: award rules (activated by an authorized actor) and award projections
 * derived from an award decision. No route reads a GPA to recognise an award.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class AwardProjectionController {
  constructor(private readonly awards: AwardProjectionService) {}

  @Post('award-rules')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary:
      'Activate a versioned award rule with every element stated (idempotent)',
  })
  @ApiCreatedResponse({ type: AwardRuleVersionResponseDto })
  activateRule(
    @Body() dto: ActivateAwardRuleDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AwardRuleVersionResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.awards.activateRule(tenantId, callerOf(req), dto);
  }

  @Post('award-projections')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary:
      'Publish an award projection from the learner award decision under the rule (idempotent)',
  })
  @ApiCreatedResponse({ type: AwardProjectionResponseDto })
  publish(
    @Body() dto: PublishAwardProjectionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AwardProjectionResponseDto> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.awards.publish(tenantId, callerOf(req), dto);
  }

  @Get('students/:studentId/award-projections')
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
      'Award projections of the learner, newest first (at most 100; 404 when none)',
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiOkResponse({ type: [AwardProjectionResponseDto] })
  list(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<AwardProjectionResponseDto[]> {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.awards.list(tenantId, callerOf(req), studentId);
  }
}

function callerOf(req: RoleScopedRequest) {
  return {
    userId: req.user.sub,
    roles: req.authorizedRoles ?? req.userRoles ?? [],
  };
}
