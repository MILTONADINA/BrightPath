import { Injectable } from '@nestjs/common';
import { UniversityFacultyService } from './university-faculty.service';
import { UniversityFacultyCreateService } from './university-faculty-create.service';
import { UniversityDepartmentsService } from './university-departments.service';
import { UniversityDepartmentsMutationsService } from './university-departments-mutations.service';
import { UniversityDashboardService } from './university-dashboard.service';
import { UniversityRegistrarDashboardService } from './university-registrar-dashboard.service';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';
import { UniversityPageQueryDto } from './dto/university-page.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';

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
  getVCStats(tenantId: string, schools: readonly string[] | null) {
    return this.dashboard.getVCStats(tenantId, schools);
  }
  getVCAnnouncements(tenantId: string) {
    return this.dashboard.getVCAnnouncements(tenantId);
  }
  getDVCStats(context: UniversityAuthorizationContext) {
    return this.dashboard.getDVCStats(context);
  }
  getDVCFaculties(context: UniversityAuthorizationContext) {
    return this.faculty.getDVCFaculties(context);
  }
  getResearchProjects(context: UniversityAuthorizationContext) {
    return this.dashboard.getResearchProjects(context);
  }
  getThesisSubmissions(context: UniversityAuthorizationContext) {
    return this.dashboard.getThesisSubmissions(context);
  }

  // ---- Dean ----
  getDeanStats(
    tenantId: string,
    userId: string,
    roles: readonly string[] | readonly ActorRoleRow[],
  ) {
    return this.dashboard.getDeanStats(tenantId, userId, roles);
  }
  getDeanDepartments(
    tenantId: string,
    userId: string,
    roles: readonly string[] | readonly ActorRoleRow[],
  ) {
    return this.dashboard.getDeanDepartments(tenantId, userId, roles);
  }
  getDeanCourseSections(
    tenantId: string,
    userId: string,
    roles: readonly string[] | readonly ActorRoleRow[],
  ) {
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
  getRegistrarStats(context: UniversityAuthorizationContext) {
    return this.registrarDashboard.getRegistrarStats(context);
  }
  getRecentStudents(context: UniversityAuthorizationContext) {
    return this.registrarDashboard.getRecentStudents(context);
  }
  getTranscriptRequests(context: UniversityAuthorizationContext) {
    return this.registrarDashboard.getTranscriptRequests(context);
  }

  // ---- Faculty CRUD ----
  getFaculties(context: UniversityAuthorizationContext) {
    return this.faculty.getFaculties(context);
  }
  getFacultyById(context: UniversityAuthorizationContext, id: string) {
    return this.faculty.getFacultyById(context, id);
  }
  createFaculty(
    context: UniversityAuthorizationContext,
    data: CreateFacultyDto,
  ) {
    return this.facultyCreate.createFaculty(context, data);
  }
  updateFaculty(
    context: UniversityAuthorizationContext,
    id: string,
    data: UpdateFacultyDto,
  ) {
    return this.faculty.updateFaculty(context, id, data);
  }
  deleteFaculty(context: UniversityAuthorizationContext, id: string) {
    return this.faculty.deleteFaculty(context, id);
  }
  getPotentialDeans(context: UniversityAuthorizationContext) {
    return this.faculty.getPotentialDeans(context);
  }
  getFacultiesSimple(context: UniversityAuthorizationContext) {
    return this.faculty.getFacultiesSimple(context);
  }

  // ---- Departments CRUD ----
  getDepartments(context: UniversityAuthorizationContext) {
    return this.departments.getDepartments(context);
  }
  getDepartmentById(context: UniversityAuthorizationContext, id: string) {
    return this.departments.getDepartmentById(context, id);
  }
  createDepartment(
    context: UniversityAuthorizationContext,
    data: {
      name: string;
      code: string;
      faculty_id: string;
      description?: string;
      chair_id?: string;
    },
  ) {
    return this.departmentsMutations.createDepartment(context, data);
  }
  updateDepartment(
    context: UniversityAuthorizationContext,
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
    return this.departmentsMutations.updateDepartment(context, id, data);
  }
  deleteDepartment(context: UniversityAuthorizationContext, id: string) {
    return this.departments.deleteDepartment(context, id);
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
