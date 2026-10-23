import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Request,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { ResearchProjectRowDto } from './dto/academic-page-rows.dto';
import { ApiIdKeysetPage } from '../common/dto/id-keyset-page-response.dto';
import { ResearchProjectsService } from './research-projects.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { IdKeysetQueryDto } from '../common/dto/id-keyset-query.dto';
import {
  CreateResearchProjectDto,
  UpdateResearchProjectDto,
} from './dto/research-project.dto';

/**
 * Research Projects Controller (academic module)
 * Postgraduate research-project register for university/TVET tenants.
 */
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@Controller('academic/research-projects')
@UseGuards(SupabaseGuard, RolesGuard)
export class ResearchProjectsController {
  constructor(private readonly service: ResearchProjectsService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD, UserRole.TEACHER)
  @ApiOperation({ summary: 'List research projects for the current tenant' })
  @ApiIdKeysetPage(
    'Keyset page `{ data, meta }` of research projects',
    ResearchProjectRowDto,
  )
  findAll(
    @Request() req: AuthenticatedRequest,
    @Query() query: IdKeysetQueryDto,
  ) {
    return this.service.findAll(req.user.sub, query);
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Create a research project' })
  @ApiResponse({ status: 201, description: 'Research project created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'No role row authorizes this school',
  })
  @ApiResponse({ status: 404, description: 'Program enrollment not found' })
  create(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateResearchProjectDto,
  ) {
    return this.service.create(req.user.sub, dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Update a research project' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Research project updated' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'No role row authorizes this school',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
    @Body() dto: UpdateResearchProjectDto,
  ) {
    return this.service.update(id, req.user.sub, dto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.HOD)
  @ApiOperation({ summary: 'Delete a research project' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Research project deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'No role row authorizes this school',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.service.remove(id, req.user.sub);
  }
}
