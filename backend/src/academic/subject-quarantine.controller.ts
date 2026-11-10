import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  AssignSubjectSchoolDto,
  SubjectQuarantineQueryDto,
} from './dto/subject-definition.dto';
import { SubjectQuarantineService } from './subject-quarantine.service';
import type { SubjectActor } from './subject-definition-scope.helper';

/**
 * Admin queue for subjects with no resolvable school (FR-013 quarantine). Only
 * tenant-wide authority reads or assigns them, so a school-scoped admin cannot
 * claim a subject that belongs to another school.
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Tenant-wide authority required' })
@Controller('academic/subject-quarantine')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectQuarantineController {
  constructor(private readonly quarantine: SubjectQuarantineService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'List subjects needing a school assignment (keyset, max 100)',
  })
  @ApiResponse({ status: 200, description: 'Page of quarantined subjects' })
  list(
    @Request() req: RoleScopedRequest,
    @Query() query: SubjectQuarantineQueryDto,
  ) {
    return this.quarantine.listQuarantined(this.actor(req), query);
  }

  @Post(':id/assign-school')
  @Roles(UserRole.ADMIN)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Assign a quarantined subject to one school' })
  @ApiResponse({ status: 201, description: 'Subject assigned to the school' })
  @ApiResponse({ status: 404, description: 'Subject not in quarantine' })
  @ApiResponse({
    status: 409,
    description: 'Code already in use in the target school',
  })
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
    @Body() dto: AssignSubjectSchoolDto,
  ) {
    return this.quarantine.assignSchool(this.actor(req), id, dto);
  }

  private actor(req: RoleScopedRequest): SubjectActor {
    return {
      tenantId: requireTenantId(req.user?.tenant_id),
      actorUserId: requireActorId(req.user?.sub),
      scope: req.organizationScope ?? {
        tenantWide: false,
        organizationIds: [],
      },
    };
  }
}
