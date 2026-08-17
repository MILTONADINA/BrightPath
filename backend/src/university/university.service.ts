import { Injectable } from '@nestjs/common';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityFacultyCreateService } from './university-faculty-create.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';
import { UniversityPageQueryDto } from './dto/university-page.dto';

/**
 * UniversityService — thin facade delegating to focused sub-services.
 * Controllers continue injecting this class; public API is unchanged.
 */
@Injectable()
export class UniversityService {
  constructor(
    private readonly faculty: UniversityFacultyService,
    private readonly facultyCreate: UniversityFacultyCreateService,
    private readonly departments: UniversityDepartmentsService,
    private readonly departmentsMutations: UniversityDepartmentsMutationsService,
    private readonly dashboard: UniversityDashboardService,
    private readonly registrarDashboard: UniversityRegistrarDashboardService,
  ) {}

  // ---- VC / DVC Dashboard ----
  getVCStats(tenantId: string) {
    return this.dashboard.getVCStats(tenantId);
  }
  getVCAnnouncements(tenantId: string) {
    return this.dashboard.getVCAnnouncements(tenantId);
  }
  getDVCStats(tenantId: string) {
    return this.dashboard.getDVCStats(tenantId);
  }
  getDVCFaculties(tenantId: string) {
    return this.faculty.getDVCFaculties(tenantId);
  }
  getResearchProjects(tenantId: string) {
    return this.dashboard.getResearchProjects(tenantId);
  }
  getThesisSubmissions(tenantId: string) {
    return this.dashboard.getThesisSubmissions(tenantId);
  }

  // ---- Dean ----
  getDeanStats(tenantId: string, userId: string, roles: string[]) {
    return this.dashboard.getDeanStats(tenantId, userId, roles);
  }
  getDeanDepartments(tenantId: string, userId: string, roles: string[]) {
    return this.dashboard.getDeanDepartments(tenantId, userId, roles);
  }
  getDeanCourseSections(tenantId: string, userId: string, roles: string[]) {
    return this.dashboard.getDeanCourseSections(tenantId, userId, roles);
  }

  // ---- Lecturer ----
  getLecturerStats(tenantId: string, userId: string) {
    return this.dashboard.getLecturerStats(tenantId, userId);
  }
  getLecturerCourses(tenantId: string, userId: string) {
    return this.dashboard.getLecturerCourses(tenantId, userId);
  }

  // ---- Registrar ----
  getRegistrarStats(tenantId: string) {
    return this.registrarDashboard.getRegistrarStats(tenantId);
  }
  getRecentStudents(tenantId: string) {
    return this.registrarDashboard.getRecentStudents(tenantId);
  }
  getTranscriptRequests(tenantId: string) {
    return this.registrarDashboard.getTranscriptRequests(tenantId);
  }

  // ---- Faculty CRUD ----
  getFaculties(tenantId: string) {
    return this.faculty.getFaculties(tenantId);
  }
  getFacultyById(tenantId: string, id: string) {
    return this.faculty.getFacultyById(tenantId, id);
  }
  createFaculty(tenantId: string, data: CreateFacultyDto) {
    return this.facultyCreate.createFaculty(tenantId, data);
  }
  updateFaculty(tenantId: string, id: string, data: UpdateFacultyDto) {
    return this.faculty.updateFaculty(tenantId, id, data);
  }
  deleteFaculty(tenantId: string, id: string) {
    return this.faculty.deleteFaculty(tenantId, id);
  }
  getPotentialDeans(tenantId: string) {
    return this.faculty.getPotentialDeans(tenantId);
  }
  getFacultiesSimple(tenantId: string) {
    return this.faculty.getFacultiesSimple(tenantId);
  }

  // ---- Departments CRUD ----
  getDepartments(tenantId: string) {
    return this.departments.getDepartments(tenantId);
  }
  getDepartmentById(tenantId: string, id: string) {
    return this.departments.getDepartmentById(tenantId, id);
  }
  createDepartment(
    tenantId: string,
    data: {
      name: string;
      code: string;
      faculty_id: string;
      description?: string;
      chair_id?: string;
    },
  ) {
    return this.departmentsMutations.createDepartment(tenantId, data);
  }
  updateDepartment(
    tenantId: string,
    id: string,
    data: {
      name?: string;
      code?: string;
      faculty_id?: string;
      description?: string;
      chair_id?: string | null;
      is_active?: boolean;
    },
  ) {
    return this.departmentsMutations.updateDepartment(tenantId, id, data);
  }
  deleteDepartment(tenantId: string, id: string) {
    return this.departments.deleteDepartment(tenantId, id);
  }
  getDeptChairStats(tenantId: string, userId: string, roles: string[]) {
    return this.departments.getDeptChairStats(tenantId, userId, roles);
  }
  getDeptCourses(tenantId: string, userId: string, roles: string[]) {
    return this.departments.getDeptCourses(tenantId, userId, roles);
  }
  getDeptStaff(tenantId: string, userId: string, roles: string[]) {
    return this.departments.getDeptStaff(tenantId, userId, roles);
  }
  getDeptCoursesPage(
    tenantId: string,
    userId: string,
    roles: string[],
    query: UniversityPageQueryDto,
  ) {
    return this.departments.getDeptCoursesPage(tenantId, userId, roles, query);
  }
  getDeptStaffPage(
    tenantId: string,
    userId: string,
    roles: string[],
    query: UniversityPageQueryDto,
  ) {
    return this.departments.getDeptStaffPage(tenantId, userId, roles, query);
  }
}
