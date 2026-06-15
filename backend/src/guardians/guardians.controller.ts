import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Request } from 'express';
import { GuardiansService } from './guardians.service';
import { CreateGuardianDto } from './dto/create-guardian.dto';
import { UpdateGuardianDto } from './dto/update-guardian.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

@ApiTags('Guardians')
@ApiBearerAuth('supabase-jwt')
@Controller('guardians')
@UseGuards(SupabaseGuard, RolesGuard)
export class GuardiansController {
  constructor(private readonly guardiansService: GuardiansService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a new guardian' })
  @ApiResponse({ status: 201, description: 'Guardian created successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  create(@Body() createGuardianDto: CreateGuardianDto, @Req() req: Request) {
    // Always enforce tenant_id from authenticated user's token
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.create(createGuardianDto, tenantId);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'List all guardians for an organization' })
  @ApiResponse({ status: 200, description: 'List of guardians returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden – insufficient role' })
  findAll(
    @Query('organizationId') organizationId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findAll(tenantId, organizationId);
  }

  @Get('student/:studentId')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER, UserRole.PARENT)
  // R62-01: a PARENT may read ONLY their own child's guardians. ParentChildGuard
  // reads the :studentId param and verifies the caller's guardian link (staff
  // roles < hierarchy 80 short-circuit); without it a parent could enumerate any
  // in-tenant classmate's studentId and read other families' guardian PII.
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get guardians for a specific student' })
  @ApiResponse({
    status: 200,
    description: 'List of guardians for the student',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Student not found' })
  findByStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findByStudentId(studentId, tenantId);
  }

  @Get('phone/:phone')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Find a guardian by phone number' })
  @ApiResponse({ status: 200, description: 'Guardian details returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Guardian not found' })
  findByPhone(@Param('phone') phone: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findByPhone(phone, tenantId);
  }

  @Get(':id')
  // R62-01: staff-only. `:id` is a GUARDIAN id (not a studentId), so
  // ParentChildGuard cannot scope it; and the parent self-service flow reads its
  // child's guardians via GET /guardians/student/:studentId, never an arbitrary
  // guardian by id. Dropping PARENT here closes the cross-family PII enumeration
  // (GET /guardians/:id returned any in-tenant guardian + joined student names).
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.TEACHER)
  @ApiOperation({ summary: 'Get a guardian by ID' })
  @ApiResponse({ status: 200, description: 'Guardian details returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Guardian not found' })
  findOne(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.findOne(id, tenantId);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Update a guardian record' })
  @ApiResponse({ status: 200, description: 'Guardian updated successfully' })
  @ApiResponse({ status: 400, description: 'Invalid input data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Guardian not found' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateGuardianDto: UpdateGuardianDto,
    @Req() req: Request,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.update(id, tenantId, updateGuardianDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a guardian record' })
  @ApiResponse({ status: 200, description: 'Guardian deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Guardian not found' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.guardiansService.remove(id, tenantId);
  }
}
