import { ClosedProgrammeListGuard } from './academic/closed-programme-list.guard';
import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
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
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { ProgramsService } from './academic/programs.service';
import { programsListOrganizationId } from './academic/programs-list-page.helper';
import { ProgramsListQueryDto } from './academic/dto/programs-list-query.dto';
import { requestActorId, requestTenantId } from './common/request-identity';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import {
  CreateProgramDto,
  UpdateProgramDto,
} from './academic/dto/academic.dto';
@ApiTags('Academic')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('academic')
@UseGuards(SupabaseGuard, RolesGuard, ClosedProgrammeListGuard)
export class AcademicProgramsCoursesController {
  constructor(private readonly programsService: ProgramsService) {}
  @Post('programs')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new program' })
  @ApiResponse({ status: 201, description: 'Program created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  createProgram(
    @Request() req: Express.Request,
    @Body() data: CreateProgramDto,
  ) {
    return this.programsService.create(
      requestActorId(req),
      data as unknown as Prisma.programsUncheckedCreateInput,
    );
  }
  @Get('programs')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'List all programs for the current tenant' })
  @ApiResponse({
    status: 200,
    description: 'Page: { data, meta: { total, limit, hasMore, nextCursor } }',
  })
  findAllPrograms(
    @Request() req: Express.Request,
    @Query() query: ProgramsListQueryDto,
  ) {
    return this.programsService.findAll(
      requestActorId(req),
      programsListOrganizationId(query),
      query,
    );
  }
  // Declared before `programs/:id` so ParseUUIDPipe cannot capture this literal.
  // captures it and 400s, silently zeroing the admin enrollment stats.
  @Get('programs/enrollment-counts')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER)
  @ApiOperation({
    summary: 'Active student enrollment counts keyed by program id',
  })
  @ApiResponse({ status: 200, description: 'Map of program id -> count' })
  getProgramEnrollmentCounts(@Request() req: Express.Request) {
    return this.programsService.getEnrollmentCounts(requestActorId(req));
  }
  @Get('programs/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.PRINCIPAL,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.STUDENT,
    UserRole.OWNER,
  )
  @ApiOperation({ summary: 'Get a single program by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Program details' })
  @ApiResponse({ status: 404, description: 'Program not found' })
  findOneProgram(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.programsService.findOne(
      id,
      requestTenantId(req),
      requestActorId(req),
    );
  }
  @Patch('programs/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a program' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Program updated' })
  @ApiResponse({ status: 404, description: 'Program not found' })
  updateProgram(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateProgramDto,
    @Request() req: Express.Request,
  ) {
    return this.programsService.update(
      id,
      requestTenantId(req),
      data,
      requestActorId(req),
    );
  }

  @Delete('programs/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete a program' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Program deleted' })
  removeProgram(
    @Param('id', ParseUUIDPipe) id: string,
    @Request() req: Express.Request,
  ) {
    return this.programsService.remove(
      id,
      requestTenantId(req),
      requestActorId(req),
    );
  }
}
