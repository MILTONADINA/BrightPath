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
import { AcademicLevelStructuresService } from './academic-level-structures.service';
import { AcademicLevelStructureQueryService } from './academic-level-structure-query.service';
import type { AcademicLevelActor } from './academic-level-structure-read.helper';
import {
  CreateLevelStructureDto,
  LevelStructureInForceQueryDto,
  LevelStructureListQueryDto,
  SupersedeLevelStructureDto,
} from './dto/level-structure.dto';

const LEVEL_READ_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.EXAM_OFFICER,
  UserRole.OWNER,
];

/**
 * Versioned level structures (BP-ACADEMIC-LEVEL-001). Actor, tenant and school
 * scope come from the verified session; a school id in a body is only a request
 * that the scope must cover.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic/level-structures')
@UseGuards(SupabaseGuard, RolesGuard)
export class AcademicLevelStructuresController {
  constructor(
    private readonly levels: AcademicLevelStructuresService,
    private readonly queries: AcademicLevelStructureQueryService,
  ) {}

  @Post()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Create the first level structure of a school (ZERO_OR_ONE by intent_id)',
  })
  @ApiResponse({
    status: 201,
    description: 'Level structure version 1 created',
  })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 404, description: 'School not found' })
  @ApiResponse({
    status: 409,
    description:
      'School already has a structure, or intent reused for another request',
  })
  @ApiResponse({
    status: 422,
    description: 'Institution type or schema variant not admitted',
  })
  create(
    @Request() req: RoleScopedRequest,
    @Body() dto: CreateLevelStructureDto,
  ) {
    return this.levels.create(this.actor(req), dto);
  }

  @Get()
  @Roles(...LEVEL_READ_ROLES)
  @ApiOperation({
    summary:
      'List level structure versions in the caller scope (keyset, max 100)',
  })
  @ApiResponse({ status: 200, description: 'Page of level structure versions' })
  list(
    @Request() req: RoleScopedRequest,
    @Query() query: LevelStructureListQueryDto,
  ) {
    return this.queries.list(this.actor(req), query);
  }

  @Get('in-force')
  @Roles(...LEVEL_READ_ROLES)
  @ApiOperation({
    summary:
      'Resolve the level structure version in force for a school on a date',
  })
  @ApiResponse({
    status: 200,
    description: 'The version in force on that date',
  })
  @ApiResponse({
    status: 404,
    description: 'No version in force, or school not visible',
  })
  inForce(
    @Request() req: RoleScopedRequest,
    @Query() query: LevelStructureInForceQueryDto,
  ) {
    return this.queries.inForce(this.actor(req), query);
  }

  @Get(':id')
  @Roles(...LEVEL_READ_ROLES)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Read one level structure version with its levels' })
  @ApiResponse({ status: 200, description: 'Level structure version' })
  @ApiResponse({ status: 404, description: 'Level structure not found' })
  findOne(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.queries.findOne(this.actor(req), id);
  }

  @Post(':id/supersede')
  @Roles(UserRole.ADMIN)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary:
      'Append the next effective-dated version; prior versions are not changed',
  })
  @ApiResponse({ status: 201, description: 'New version created' })
  @ApiResponse({ status: 404, description: 'Level structure not found' })
  @ApiResponse({
    status: 409,
    description:
      'Already superseded, or effective date not after the version in force',
  })
  @ApiResponse({ status: 422, description: 'Institution type change refused' })
  supersede(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: RoleScopedRequest,
    @Body() dto: SupersedeLevelStructureDto,
  ) {
    return this.levels.supersede(this.actor(req), id, dto);
  }

  private actor(req: RoleScopedRequest): AcademicLevelActor {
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
