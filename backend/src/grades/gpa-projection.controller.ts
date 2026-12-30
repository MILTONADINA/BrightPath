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
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import { GpaProjectionDto } from './dto/gpa-projection.dto';
import { GpaProjectionService } from './gpa-projection.service';
import { GpaProjectionResponseDto } from './dto/gpa-projection-response.dto';

/**
 * FR-009 / US-90.5 / FR-010 / FR-027: publish a content-addressed GPA projection from
 * the frozen course results and the rule in force, and read the latest version.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/gpa-projections')
@UseGuards(SupabaseGuard, RolesGuard)
export class GpaProjectionController {
  constructor(private readonly projections: GpaProjectionService) {}

  @Post('students/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Publish the GPA projection of a student as the next content-addressed version (refused 422 with the retained projection when the rule, scale or a letter is incomplete)',
  })
  @ApiConflictResponse({
    description:
      'GPA.PROJECTION.SOURCE_MISMATCH (FR-027): the rule, scale or published results changed between the frozen generation and the append; nothing is written and the retained projection stays current',
  })
  @ApiResponse({
    status: 201,
    type: GpaProjectionResponseDto,
    description: 'Created',
  })
  publish(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: GpaProjectionDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.projections.publish(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      studentId,
      dto,
    );
  }

  @Get('students/:studentId/current')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.REGISTRAR)
  @ApiOperation({
    summary:
      'Read the latest GPA projection of a student (404 when none; never the cumulative_gpa cache)',
  })
  @ApiOkResponse({ type: GpaProjectionResponseDto })
  current(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<GpaProjectionResponseDto> {
    return this.projections.current(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      studentId,
    );
  }
}
