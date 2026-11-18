import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from './grades-require-tenant.helper';
import {
  DecideStandingAppealDto,
  FileStandingAppealDto,
} from './dto/academic-standing-appeal.dto';
import { AcademicStandingAppealEventResponseDto } from './dto/academic-standing-response.dto';
import { AcademicStandingAppealService } from './academic-standing-appeal.service';

/**
 * FR-028: file an appeal against a standing decision, and record its reasoned outcome.
 */
@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicStandingAppealController {
  constructor(private readonly appeals: AcademicStandingAppealService) {}

  @Post('standing/decisions/:decisionId/appeals')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary:
      'File an appeal against a standing decision; late filing needs a recorded exception (idempotent)',
  })
  @ApiParam({ name: 'decisionId', format: 'uuid' })
  @ApiCreatedResponse({ type: AcademicStandingAppealEventResponseDto })
  file(
    @Param('decisionId', ParseUUIDPipe) decisionId: string,
    @Body() dto: FileStandingAppealDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AcademicStandingAppealEventResponseDto> {
    return this.appeals.file(
      requireTenantId(req.user.tenant_id),
      callerOf(req),
      decisionId,
      dto,
    );
  }

  @Post('standing/appeals/:appealId/outcome')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.REGISTRAR,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({
    summary:
      'Record the reasoned, immutable outcome of an appeal by a reviewer who did not file or decide it (idempotent)',
  })
  @ApiParam({ name: 'appealId', format: 'uuid' })
  @ApiCreatedResponse({ type: AcademicStandingAppealEventResponseDto })
  decide(
    @Param('appealId', ParseUUIDPipe) appealId: string,
    @Body() dto: DecideStandingAppealDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AcademicStandingAppealEventResponseDto> {
    return this.appeals.decide(
      requireTenantId(req.user.tenant_id),
      callerOf(req),
      appealId,
      dto,
    );
  }
}

function callerOf(req: RoleScopedRequest) {
  return {
    userId: req.user.sub,
    roles: req.authorizedRoles ?? req.userRoles ?? [],
  };
}
