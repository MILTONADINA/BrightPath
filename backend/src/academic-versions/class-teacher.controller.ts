import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  SchoolCapability,
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  requestActorId,
  requestRoleScope,
  requestTenantId,
} from '../common/request-identity';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  ClassTeacherService,
  type ClassTeacherCaller,
} from './class-teacher.service';
import {
  ClassTeacherAssignDto,
  ClassTeacherClearQueryDto,
  ClassTeacherListQueryDto,
  ClassTeacherPageDto,
  ClassTeacherWrittenDto,
} from './dto/class-teacher.dto';

const caller = (req: SchoolCapabilityRequest): ClassTeacherCaller => ({
  actorId: requestActorId(req),
  tenantId: requestTenantId(req),
  scope: requestRoleScope(req),
});

/** Feature 31 FR-001.c: who is the class teacher of each section. */
@ApiTags('Academic versions')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@Controller('academic/class-teachers')
@UseGuards(SupabaseGuard, SchoolCapabilityGuard)
@SchoolCapability('BP-ACADEMIC-ASSIGNMENT-001')
export class ClassTeacherController {
  constructor(private readonly teachers: ClassTeacherService) {}

  @Get()
  @ProjectResponseOnto(ClassTeacherPageDto)
  @ApiOperation({
    summary: 'Sections of this school and their class teacher (max 100 a page)',
  })
  @ApiOkResponse({ type: ClassTeacherPageDto })
  list(
    @Req() req: SchoolCapabilityRequest,
    @Query() query: ClassTeacherListQueryDto,
  ) {
    return this.teachers.list(caller(req), query);
  }

  @Put(':sectionId')
  @ProjectResponseOnto(ClassTeacherWrittenDto)
  @ApiOperation({ summary: 'Name the class teacher of a section' })
  @ApiParam({ name: 'sectionId', format: 'uuid' })
  @ApiOkResponse({ type: ClassTeacherWrittenDto })
  @ApiNotFoundResponse({ description: 'Section or staff member not found' })
  assign(
    @Req() req: SchoolCapabilityRequest,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Body() dto: ClassTeacherAssignDto,
  ) {
    return this.teachers.assign(caller(req), sectionId, dto);
  }

  @Delete(':sectionId')
  @ProjectResponseOnto(ClassTeacherWrittenDto)
  @ApiOperation({ summary: 'Clear the class teacher of a section' })
  @ApiParam({ name: 'sectionId', format: 'uuid' })
  @ApiOkResponse({ type: ClassTeacherWrittenDto })
  @ApiNotFoundResponse({ description: 'Section not found' })
  clear(
    @Req() req: SchoolCapabilityRequest,
    @Param('sectionId', ParseUUIDPipe) sectionId: string,
    @Query() query: ClassTeacherClearQueryDto,
  ) {
    return this.teachers.clear(caller(req), sectionId, query.intent_id);
  }
}
