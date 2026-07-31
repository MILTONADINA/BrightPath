import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { GradesService } from './grades.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateGradeDto, BulkGradesArrayPipe } from './dto/create-grade.dto';
import { UpdateGradeDto } from './dto/update-grade.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ApiBulkGradesBody } from './grades-bulk-api.decorator';

@ApiTags('Grades')
@ApiBearerAuth('supabase-jwt')
@Controller('grades')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly ownership: GradesOwnershipService,
  ) {}

  // ============ GRADE CRUD ============

  @Post()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Create a single grade entry' })
  @ApiResponse({ status: 201, description: 'Grade created' })
  create(@Body() createDto: CreateGradeDto, @Req() req: AuthenticatedRequest) {
    return this.gradesService.create(createDto, req.user.sub, req.userRoles);
  }

  @Post('bulk')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Create multiple grade entries at once' })
  @ApiBulkGradesBody()
  @ApiResponse({ status: 201, description: 'Grades created' })
  createBulk(
    @Body(BulkGradesArrayPipe) createDtos: CreateGradeDto[],
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.createBulk(
      createDtos,
      req.user.sub,
      req.userRoles,
    );
  }

  @Post('upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create or update a grade entry (upsert)' })
  @ApiResponse({ status: 201, description: 'Grade created or updated' })
  upsert(@Body() createDto: CreateGradeDto, @Req() req: AuthenticatedRequest) {
    return this.gradesService.upsert(createDto, req.user.sub, req.userRoles);
  }

  @Post('bulk-upsert')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Bulk create or update grade entries' })
  @ApiBulkGradesBody()
  @ApiResponse({ status: 201, description: 'Grades created/updated' })
  bulkUpsert(
    @Body(BulkGradesArrayPipe) createDtos: CreateGradeDto[],
    @Req() req: AuthenticatedRequest,
  ) {
    return this.gradesService.bulkUpsert(
      createDtos,
      req.user.sub,
      req.userRoles,
    );
  }

  @Patch(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Update a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: UpdateGradeDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    await this.ownership.assertCanMutate(
      id,
      tenantId,
      req.user.sub,
      req.userRoles,
    );
    return this.gradesService.update(id, tenantId, updateDto, req.user.sub);
  }

  @Delete(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.HOD,
  )
  @ApiOperation({ summary: 'Delete a grade entry' })
  @ApiParam({ name: 'id', format: 'uuid' })
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    await this.ownership.assertCanMutate(
      id,
      tenantId,
      req.user.sub,
      req.userRoles,
    );
    return this.gradesService.remove(id, tenantId, req.user.sub);
  }
}
