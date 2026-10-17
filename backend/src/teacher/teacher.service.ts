import { Injectable } from '@nestjs/common';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherLmsService } from './teacher-lms.service';
import { TeacherStudentsService } from './teacher-students.service';
import { TeacherParentsService } from './teacher-parents.service';
import { TeacherCaller } from './teacher-caller';
import type { TeacherAssessmentCreateInput } from './teacher-assessment-mutations.helper';
@Injectable()
export class TeacherService {
  constructor(
    private classes: TeacherClassesService,
    private assessments: TeacherAssessmentsService,
    private lms: TeacherLmsService,
    private students: TeacherStudentsService,
    private parents: TeacherParentsService,
  ) {}
  getStaffRecord(userId: string, tenantId: string) {
    return this.classes.getStaffRecord(userId, tenantId);
  }
  getTeacherClasses(userId: string, tenantId: string, caller?: TeacherCaller) {
    return this.classes.getTeacherClasses(userId, tenantId, caller);
  }
  getTimetable(userId: string, tenantId: string, date?: string) {
    return this.classes.getTimetable(userId, tenantId, date);
  }
  getMyClasses(userId: string, tenantId: string, caller?: TeacherCaller) {
    return this.classes.getMyClasses(userId, tenantId, caller);
  }
  getClassRoster(classId: string, tenantId: string, caller?: TeacherCaller) {
    return this.classes.getClassRoster(classId, tenantId, caller);
  }
  getTeacherSubjects(userId: string, tenantId: string, caller?: TeacherCaller) {
    return this.classes.getTeacherSubjects(userId, tenantId, caller);
  }
  getClassEnrollments(
    classId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.classes.getClassEnrollments(classId, tenantId, caller);
  }
  getCurrentTerm(tenantId: string) {
    return this.classes.getCurrentTerm(tenantId);
  }
  getTeacherCourses(userId: string, tenantId: string, caller?: TeacherCaller) {
    return this.students.getTeacherCourses(userId, tenantId, caller);
  }
  getClassesAndSubjects(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.students.getClassesAndSubjects(userId, tenantId, caller);
  }
  getTeacherStats(userId: string, tenantId: string, caller?: TeacherCaller) {
    return this.students.getTeacherStats(userId, tenantId, caller);
  }
  getTeacherStudents(userId: string, tenantId: string, caller?: TeacherCaller) {
    return this.students.getTeacherStudents(userId, tenantId, caller);
  }
  getLMSStats(userId: string, tenantId: string) {
    return this.lms.getLMSStats(userId, tenantId);
  }
  getTeacherAssignments(userId: string, tenantId: string) {
    return this.lms.getTeacherAssignments(userId, tenantId);
  }
  getClassGrades(
    ...args: Parameters<TeacherAssessmentsService['getClassGrades']>
  ) {
    return this.assessments.getClassGrades(...args);
  }
  getTeacherMaterials(userId: string) {
    return this.lms.getTeacherMaterials(userId);
  }
  getRecentAssignments(userId: string, tenantId: string, limit?: number) {
    return this.lms.getRecentAssignments(userId, tenantId, limit);
  }
  getRecentSubmissions(userId: string, tenantId: string, limit?: number) {
    return this.lms.getRecentSubmissions(userId, tenantId, limit);
  }
  getHomework(...args: Parameters<TeacherLmsService['getHomework']>) {
    return this.lms.getHomework(...args);
  }
  createHomework(data: Parameters<TeacherLmsService['createHomework']>[0]) {
    return this.lms.createHomework(data);
  }
  getTeacherAssessments(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.assessments.getTeacherAssessments(userId, tenantId, caller);
  }
  createAssessment(data: TeacherAssessmentCreateInput, caller?: TeacherCaller) {
    return this.assessments.createAssessment(data, caller);
  }
  deleteAssessment(
    assessmentId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.assessments.deleteAssessment(assessmentId, tenantId, caller);
  }
  getAssessmentDetail(
    assessmentId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.assessments.getAssessmentDetail(assessmentId, tenantId, caller);
  }
  getAssessmentRoster(
    assessmentId: string,
    tenantId: string,
    caller?: TeacherCaller,
    query?: { after?: string; limit?: number },
  ) {
    return this.assessments.getAssessmentRoster(
      assessmentId,
      tenantId,
      caller,
      query,
    );
  }
  saveGrades(
    assessmentId: string,
    grades: { student_id: string; marks: number; grade?: string }[],
    enteredBy: string,
    tenantId: string,
    roles?: string[],
  ) {
    return this.assessments.saveGrades(
      assessmentId,
      grades,
      enteredBy,
      tenantId,
      roles,
    );
  }
  getTermAssessments(tenantId: string, caller?: TeacherCaller) {
    return this.assessments.getTermAssessments(tenantId, caller);
  }
  getCATs(
    classId: string | undefined,
    termId: string | undefined,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.assessments.getCATs(classId, termId, tenantId, caller);
  }
  getGradeStatus(classId: string, subjectId: string, tenantId: string) {
    return this.assessments.getGradeStatus(classId, subjectId, tenantId);
  }
  getClassStudentCount(
    classId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.assessments.getClassStudentCount(classId, tenantId, caller);
  }
  getAssignmentStats(userId: string, tenantId: string) {
    return this.assessments.getAssignmentStats(userId, tenantId);
  }
  getAnalyticsClasses(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.parents.getAnalyticsClasses(userId, tenantId, caller);
  }
  getAnalyticsPerformance(
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.parents.getAnalyticsPerformance(userId, tenantId, caller);
  }
  getClassParents(
    classId: string,
    userId: string,
    tenantId: string,
    caller: TeacherCaller | string[] = [],
  ) {
    return this.parents.getClassParents(classId, userId, tenantId, caller);
  }
  getAllParents(userId: string, tenantId: string, caller?: TeacherCaller) {
    return this.parents.getAllParents(userId, tenantId, caller);
  }
  getParentsByIds(
    ids: string[],
    userId: string,
    tenantId: string,
    caller?: TeacherCaller,
  ) {
    return this.parents.getParentsByIds(ids, userId, tenantId, caller);
  }
}
