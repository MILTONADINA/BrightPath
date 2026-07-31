import { Injectable } from '@nestjs/common';
import { TeacherClassesService } from './teacher-classes.service';
import { TeacherAssessmentsService } from './teacher-assessments.service';
import { TeacherLmsService } from './teacher-lms.service';
import { TeacherStudentsService } from './teacher-students.service';
import { TeacherParentsService } from './teacher-parents.service';
import { TeacherCaller } from './teacher-caller';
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
  getTeacherClasses(userId: string, tenantId: string) {
    return this.classes.getTeacherClasses(userId, tenantId);
  }
  getTimetable(userId: string, tenantId: string, date?: string) {
    return this.classes.getTimetable(userId, tenantId, date);
  }
  getMyClasses(userId: string, tenantId: string) {
    return this.classes.getMyClasses(userId, tenantId);
  }
  getClassRoster(classId: string, tenantId: string, caller?: TeacherCaller) {
    return this.classes.getClassRoster(classId, tenantId, caller);
  }
  getTeacherSubjects(userId: string, tenantId: string) {
    return this.classes.getTeacherSubjects(userId, tenantId);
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
  getTeacherCourses(userId: string, tenantId: string) {
    return this.students.getTeacherCourses(userId, tenantId);
  }
  getClassesAndSubjects(userId: string, tenantId: string) {
    return this.students.getClassesAndSubjects(userId, tenantId);
  }
  getTeacherStats(userId: string, tenantId: string) {
    return this.students.getTeacherStats(userId, tenantId);
  }
  getTeacherStudents(userId: string, tenantId: string) {
    return this.students.getTeacherStudents(userId, tenantId);
  }
  getLMSStats(userId: string, tenantId: string) {
    return this.lms.getLMSStats(userId, tenantId);
  }
  getTeacherAssignments(userId: string, tenantId: string) {
    return this.lms.getTeacherAssignments(userId, tenantId);
  }
  getClassGrades(
    classId: string,
    subjectId: string,
    tenantId: string,
    caller?: TeacherCaller,
    termId?: string,
  ) {
    return this.assessments.getClassGrades(
      classId,
      subjectId,
      tenantId,
      caller,
      termId,
    );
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
  getHomework(userId: string, tenantId: string, classId?: string) {
    return this.lms.getHomework(userId, tenantId, classId);
  }
  createHomework(data: {
    title: string;
    description?: string;
    class_id: string;
    subject_id: string;
    due_date?: string;
    created_by: string;
    tenant_id: string;
  }) {
    return this.lms.createHomework(data);
  }
  getTeacherAssessments(userId: string, tenantId: string) {
    return this.assessments.getTeacherAssessments(userId, tenantId);
  }
  createAssessment(
    data: {
      title: string;
      type: string;
      class_id: string;
      subject_id: string;
      date?: string;
      max_marks?: number;
      tenant_id: string;
      term_id?: string;
    },
    caller?: { userId: string; roles?: string[] },
  ) {
    return this.assessments.createAssessment(data, caller);
  }
  deleteAssessment(
    assessmentId: string,
    tenantId: string,
    caller?: { userId: string; roles?: string[] },
  ) {
    return this.assessments.deleteAssessment(assessmentId, tenantId, caller);
  }
  getAssessmentDetail(assessmentId: string, tenantId: string) {
    return this.assessments.getAssessmentDetail(assessmentId, tenantId);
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
  getTermAssessments(tenantId: string) {
    return this.assessments.getTermAssessments(tenantId);
  }
  getCATs(
    classId: string | undefined,
    termId: string | undefined,
    tenantId: string,
  ) {
    return this.assessments.getCATs(classId, termId, tenantId);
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
  getAnalyticsClasses(userId: string, tenantId: string) {
    return this.parents.getAnalyticsClasses(userId, tenantId);
  }
  getAnalyticsPerformance(userId: string, tenantId: string) {
    return this.parents.getAnalyticsPerformance(userId, tenantId);
  }
  getClassParents(
    classId: string,
    userId: string,
    tenantId: string,
    roles: string[] = [],
  ) {
    return this.parents.getClassParents(classId, userId, tenantId, roles);
  }
  getAllParents(userId: string, tenantId: string) {
    return this.parents.getAllParents(userId, tenantId);
  }
  getParentsByIds(ids: string[], userId: string, tenantId: string) {
    return this.parents.getParentsByIds(ids, userId, tenantId);
  }
}
