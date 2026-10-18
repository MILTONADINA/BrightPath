import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { RubricsService } from './rubrics.service';
import { RubricsWriteService } from './rubrics-write.service';
import { ListRubricsDto } from './dto/list-rubrics.dto';
import { CreateRubricDto } from './dto/create-rubric.dto';
import { UpdateRubricDto } from './dto/update-rubric.dto';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

const RUBRIC_AUTHOR_ROLES = [
  UserRole.TEACHER,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.HOD,
  UserRole.EXAM_OFFICER,
] as const;

/**
 * RubricsController — grading rubrics for standardized assessment scoring.
 * Tenant is resolved from the JWT, never from the request.
 */
@ApiTags('Rubrics')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('rubrics')
@UseGuards(SupabaseGuard, RolesGuard)
export class RubricsController {
  constructor(
    private readonly rubricsService: RubricsService,
    private readonly rubricsWriteService: RubricsWriteService,
  ) {}

  @Get()
  @Roles(...RUBRIC_AUTHOR_ROLES)
  @ApiOperation({ summary: 'List grading rubrics for the tenant' })
  @ApiResponse({ status: 200, description: 'Grading rubric list' })
  listRubrics(
    @Query() query: ListRubricsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.rubricsService.listRubrics(tenantId, query.activeOnly);
  }

  @Get(':id')
  @Roles(...RUBRIC_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Get a rubric with its criteria and levels' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Rubric with nested details' })
  @ApiResponse({ status: 404, description: 'Grading rubric not found' })
  getDetails(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.rubricsService.getRubricDetails(
      id,
      requireActorId(req.user?.sub),
    );
  }

  @Post()
  @Roles(...RUBRIC_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Create a grading rubric with criteria and levels' })
  @ApiResponse({ status: 201, description: 'Grading rubric created' })
  create(@Body() dto: CreateRubricDto, @Req() req: AuthenticatedRequest) {
    return this.rubricsWriteService.create(dto, requireActorId(req.user?.sub));
  }

  @Patch(':id')
  @Roles(...RUBRIC_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Update a grading rubric (metadata only)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grading rubric updated' })
  @ApiResponse({ status: 404, description: 'Grading rubric not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRubricDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.rubricsWriteService.update(
      id,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @Roles(...RUBRIC_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Delete a grading rubric (cascades children)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Grading rubric deleted' })
  @ApiResponse({ status: 404, description: 'Grading rubric not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    return this.rubricsService.remove(id, requireActorId(req.user?.sub));
  }
}
