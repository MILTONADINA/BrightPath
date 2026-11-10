import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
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
  ArchiveSubjectDefinitionDto,
  SupersedeSubjectDefinitionDto,
} from './dto/subject-definition.dto';
import { SubjectDefinitionsService } from './subject-definitions.service';
import type { SubjectActor } from './subject-definition-scope.helper';

/**
 * Supersede and archive for school subject definitions (BP-ACADEMIC-SUBJECT-001).
 * Create lives on SubjectsAdminController at POST /academic/subjects, and the
 * quarantine queue lives on SubjectQuarantineController, so no route here shadows
 * the existing GET :id handler.
 */
@ApiTags('Subjects')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/subjects')
@UseGuards(SupabaseGuard, RolesGuard)
export class SubjectDefinitionsController {
  constructor(private readonly definitions: SubjectDefinitionsService) {}

  @Post(':id/supersede')
  @Roles(UserRole.ADMIN)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary:
      'Supersede a subject with a new curriculum version (prior row kept)',
  })
  @ApiResponse({ status: 201, description: 'New active version created' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @ApiResponse({
    status: 409,
    description: 'Not active, or code already in use in the school',
  })
  supersede(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
    @Body() dto: SupersedeSubjectDefinitionDto,
  ) {
    return this.definitions.supersede(this.actor(req), id, dto);
  }

  @Post(':id/archive')
  @Roles(UserRole.ADMIN)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Archive a subject; references stay readable' })
  @ApiResponse({ status: 201, description: 'Subject archived' })
  @ApiResponse({ status: 404, description: 'Subject not found' })
  @ApiResponse({ status: 409, description: 'Subject already archived' })
  archive(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
    @Body() dto: ArchiveSubjectDefinitionDto,
  ) {
    return this.definitions.archive(this.actor(req), id, dto);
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
