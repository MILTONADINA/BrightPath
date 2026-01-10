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
} from '@nestjs/common';
import { UniversityService } from './university.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { Request } from 'express';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';

@Controller('university')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityController {
  constructor(private readonly universityService: UniversityService) {}

  // VC Dashboard
  @Get('vc/stats')
  @Roles(UserRole.ADMIN) // Add VC role if exists
  async getVCStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getVCStats(tenantId);
  }

  // Faculty CRUD Endpoints
  @Get('faculties')
  async getFaculties(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getFaculties(tenantId);
  }

  @Get('faculties/:id')
  async getFacultyById(@Req() req: Request, @Param('id') id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getFacultyById(tenantId, id);
  }

  @Post('faculties')
  @Roles(UserRole.ADMIN)
  async createFaculty(@Req() req: Request, @Body() data: CreateFacultyDto) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.createFaculty(tenantId, data);
  }

  @Patch('faculties/:id')
  @Roles(UserRole.ADMIN)
  async updateFaculty(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() data: UpdateFacultyDto,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.updateFaculty(tenantId, id, data);
  }

  @Delete('faculties/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async deleteFaculty(@Req() req: Request, @Param('id') id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.deleteFaculty(tenantId, id);
  }

  @Get('potential-deans')
  async getPotentialDeans(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getPotentialDeans(tenantId);
  }

  // ===========================================================================
  // Academic Departments CRUD Endpoints
  // ===========================================================================

  @Get('departments')
  async getDepartments(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDepartments(tenantId);
  }

  @Get('departments/:id')
  async getDepartmentById(@Req() req: Request, @Param('id') id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDepartmentById(tenantId, id);
  }

  @Post('departments')
  @Roles(UserRole.ADMIN)
  async createDepartment(
    @Req() req: Request,
    @Body()
    data: {
      name: string;
      code: string;
      faculty_id: string;
      description?: string;
      chair_id?: string;
    },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.createDepartment(tenantId, data);
  }

  @Patch('departments/:id')
  @Roles(UserRole.ADMIN)
  async updateDepartment(
    @Req() req: Request,
    @Param('id') id: string,
    @Body()
    data: {
      name?: string;
      code?: string;
      faculty_id?: string;
      description?: string;
      chair_id?: string | null;
      is_active?: boolean;
    },
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.updateDepartment(tenantId, id, data);
  }

  @Delete('departments/:id')
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  async deleteDepartment(@Req() req: Request, @Param('id') id: string) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.deleteDepartment(tenantId, id);
  }

  @Get('faculties-simple')
  async getFacultiesSimple(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getFacultiesSimple(tenantId);
  }

  @Get('vc/announcements')
  async getVCAnnouncements(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getVCAnnouncements(tenantId);
  }

  // Dean Dashboard
  @Get('dean/stats')
  async getDeanStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeanStats(tenantId);
  }

  @Get('dean/departments')
  async getDeanDepartments(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeanDepartments(tenantId);
  }

  @Get('dean/sections')
  async getDeanCourseSections(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeanCourseSections(tenantId);
  }

  // Lecturer Dashboard
  @Get('lecturer/stats')
  @Roles(UserRole.TEACHER)
  async getLecturerStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getLecturerStats(
      tenantId,
      req.user?.sub || '',
    );
  }

  @Get('lecturer/courses')
  @Roles(UserRole.TEACHER)
  async getLecturerCourses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getLecturerCourses(
      tenantId,
      req.user?.sub || '',
    );
  }

  // Registrar Dashboard
  @Get('registrar/stats')
  async getRegistrarStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getRegistrarStats(tenantId);
  }

  @Get('registrar/students')
  async getRecentStudents(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getRecentStudents(tenantId);
  }

  @Get('registrar/transcripts')
  async getTranscriptRequests(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getTranscriptRequests(tenantId);
  }

  // DVC Dashboard
  @Get('dvc/stats')
  async getDVCStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDVCStats(tenantId);
  }

  @Get('dvc/faculties')
  async getDVCFaculties(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDVCFaculties(tenantId);
  }

  @Get('research')
  async getResearchProjects(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getResearchProjects(tenantId);
  }

  @Get('dvc/thesis')
  async getThesisSubmissions(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getThesisSubmissions(tenantId);
  }

  // Dept Chair Dashboard
  @Get('chair/stats')
  async getDeptChairStats(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeptChairStats(tenantId);
  }

  @Get('chair/courses')
  async getDeptCourses(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeptCourses(tenantId);
  }

  @Get('chair/staff')
  async getDeptStaff(@Req() req: Request) {
    const tenantId = req.user?.tenant_id ?? '';
    return this.universityService.getDeptStaff(tenantId);
  }
}
