import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  UseGuards,
  Req,
  Body,
  Param,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';
import { CreateDepartmentDto, UpdateDepartmentDto } from './dto/department.dto';

@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityController {
  constructor(private readonly universityService: UniversityService) {}

  // VC Dashboard
  @ApiOperation({ summary: 'Get vice-chancellor dashboard stats' })
  @ApiResponse({ status: 200, description: 'Get vice-chancellor dashboard stats' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('vc/stats')
  @Roles(UserRole.ADMIN) // Add VC role if exists
  @ApiOperation({ summary: 'Get Vice Chancellor dashboard statistics' })
  @ApiResponse({ status: 200, description: 'VC stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  async getVCStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getVCStats(tenantId);
  }

  // Faculty CRUD Endpoints
  @Get('faculties')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
    UserRole.REGISTRAR,
    UserRole.DEPARTMENT_CHAIR,
    UserRole.LECTURER,
  )
  @ApiOperation({ summary: 'List all faculties' })
  @ApiResponse({ status: 200, description: 'Faculties returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFaculties(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getFaculties(tenantId);
  }

  @Get('faculties/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
    UserRole.REGISTRAR,
    UserRole.DEPARTMENT_CHAIR,
    UserRole.LECTURER,
  )
  @ApiOperation({ summary: 'Get a faculty by ID' })
  @ApiResponse({ status: 200, description: 'Faculty returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async getFacultyById(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getFacultyById(tenantId, id);
  }

  @Post('faculties')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new faculty' })
  @ApiResponse({ status: 201, description: 'Faculty created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async createFaculty(@Req() req: Request, @Body() data: CreateFacultyDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.createFaculty(tenantId, data);
  }

  @Patch('faculties/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a faculty' })
  @ApiResponse({ status: 200, description: 'Faculty updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async updateFaculty(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateFacultyDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.updateFaculty(tenantId, id, data);
  }

  @Delete('faculties/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a faculty' })
  @ApiResponse({ status: 200, description: 'Faculty deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Faculty not found' })
  async deleteFaculty(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.deleteFaculty(tenantId, id);
  }

  @Get('potential-deans')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR)
  @ApiOperation({ summary: 'Get potential dean candidates' })
  @ApiResponse({ status: 200, description: 'Potential deans returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getPotentialDeans(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getPotentialDeans(tenantId);
  }

  // ===========================================================================
  // Academic Departments CRUD Endpoints
  // ===========================================================================

  @Get('departments')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
    UserRole.REGISTRAR,
    UserRole.DEPARTMENT_CHAIR,
    UserRole.LECTURER,
  )
  @ApiOperation({ summary: 'List all departments' })
  @ApiResponse({ status: 200, description: 'Departments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDepartments(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDepartments(tenantId);
  }

  @Get('departments/:id')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
    UserRole.REGISTRAR,
    UserRole.DEPARTMENT_CHAIR,
    UserRole.LECTURER,
  )
  @ApiOperation({ summary: 'Get a department by ID' })
  @ApiResponse({ status: 200, description: 'Department returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async getDepartmentById(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDepartmentById(tenantId, id);
  }

  @Post('departments')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create a new department' })
  @ApiResponse({ status: 201, description: 'Department created successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  async createDepartment(
    @Req() req: Request,
    @Body() data: CreateDepartmentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.createDepartment(tenantId, data);
  }

  @Patch('departments/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update a department' })
  @ApiResponse({ status: 200, description: 'Department updated successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async updateDepartment(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateDepartmentDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.updateDepartment(tenantId, id, data);
  }

  @Delete('departments/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Delete a department' })
  @ApiResponse({ status: 200, description: 'Department deleted successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - admin only' })
  @ApiResponse({ status: 404, description: 'Department not found' })
  async deleteDepartment(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.deleteDepartment(tenantId, id);
  }

  @Get('faculties-simple')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
    UserRole.REGISTRAR,
    UserRole.DEPARTMENT_CHAIR,
  )
  @ApiOperation({ summary: 'Get simplified faculty list' })
  @ApiResponse({ status: 200, description: 'Simple faculty list returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getFacultiesSimple(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getFacultiesSimple(tenantId);
  }

  @Get('vc/announcements')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
  )
  @ApiOperation({ summary: 'Get VC announcements' })
  @ApiResponse({ status: 200, description: 'VC announcements returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getVCAnnouncements(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getVCAnnouncements(tenantId);
  }

  // Dean Dashboard
  @Get('dean/stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
  )
  @ApiOperation({ summary: 'Get Dean dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Dean stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeanStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeanStats(tenantId);
  }

  @Get('dean/departments')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
  )
  @ApiOperation({ summary: 'Get departments under the dean' })
  @ApiResponse({ status: 200, description: 'Dean departments returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeanDepartments(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeanDepartments(tenantId);
  }

  @Get('dean/sections')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.ASSOCIATE_DEAN,
  )
  @ApiOperation({ summary: 'Get course sections under the dean' })
  @ApiResponse({ status: 200, description: 'Dean course sections returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeanCourseSections(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeanCourseSections(tenantId);
  }

  // Lecturer Dashboard
  @Get('lecturer/stats')
  @Roles(UserRole.TEACHER)
  @ApiOperation({ summary: 'Get lecturer dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Lecturer stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLecturerStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getLecturerStats(
      tenantId,
      req.user?.sub || '',
    );
  }

  @Get('lecturer/courses')
  @Roles(UserRole.TEACHER)
  @ApiOperation({ summary: 'Get courses assigned to the lecturer' })
  @ApiResponse({ status: 200, description: 'Lecturer courses returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getLecturerCourses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getLecturerCourses(
      tenantId,
      req.user?.sub || '',
    );
  }

  // Registrar Dashboard
  @Get('registrar/stats')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get registrar dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Registrar stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRegistrarStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getRegistrarStats(tenantId);
  }

  @Get('registrar/students')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get recently enrolled students' })
  @ApiResponse({ status: 200, description: 'Recent students returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getRecentStudents(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getRecentStudents(tenantId);
  }

  @Get('registrar/transcripts')
  @Roles(UserRole.ADMIN, UserRole.VICE_CHANCELLOR, UserRole.REGISTRAR)
  @ApiOperation({ summary: 'Get transcript requests' })
  @ApiResponse({ status: 200, description: 'Transcript requests returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTranscriptRequests(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getTranscriptRequests(tenantId);
  }

  // DVC Dashboard
  @Get('dvc/stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
  )
  @ApiOperation({ summary: 'Get DVC dashboard statistics' })
  @ApiResponse({ status: 200, description: 'DVC stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDVCStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDVCStats(tenantId);
  }

  @Get('dvc/faculties')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
  )
  @ApiOperation({ summary: 'Get faculties for DVC dashboard' })
  @ApiResponse({ status: 200, description: 'DVC faculties returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDVCFaculties(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDVCFaculties(tenantId);
  }

  @Get('research')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.LECTURER,
  )
  @ApiOperation({ summary: 'Get research projects' })
  @ApiResponse({ status: 200, description: 'Research projects returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getResearchProjects(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getResearchProjects(tenantId);
  }

  @Get('dvc/thesis')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEPUTY_VICE_CHANCELLOR,
  )
  @ApiOperation({ summary: 'Get thesis submissions' })
  @ApiResponse({ status: 200, description: 'Thesis submissions returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getThesisSubmissions(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getThesisSubmissions(tenantId);
  }

  // Dept Chair Dashboard
  @Get('chair/stats')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.DEPARTMENT_CHAIR,
  )
  @ApiOperation({ summary: 'Get department chair dashboard statistics' })
  @ApiResponse({ status: 200, description: 'Dept chair stats returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeptChairStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeptChairStats(tenantId);
  }

  @Get('chair/courses')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.DEPARTMENT_CHAIR,
  )
  @ApiOperation({ summary: 'Get department courses' })
  @ApiResponse({ status: 200, description: 'Department courses returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeptCourses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeptCourses(tenantId);
  }

  @Get('chair/staff')
  @Roles(
    UserRole.ADMIN,
    UserRole.VICE_CHANCELLOR,
    UserRole.DEAN,
    UserRole.DEPARTMENT_CHAIR,
  )
  @ApiOperation({ summary: 'Get department staff' })
  @ApiResponse({ status: 200, description: 'Department staff returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getDeptStaff(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeptStaff(tenantId);
  }
}
