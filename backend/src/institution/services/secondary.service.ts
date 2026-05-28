import { Injectable } from '@nestjs/common';
import { SecondaryPrefectService } from './secondary-prefect.service';
import { SecondaryUniversityService } from './secondary-university.service';
import { SecondarySubjectCombinationService } from './secondary-subject-combination.service';
import {
  CreateSubjectCombinationDto,
  AppointPrefectDto,
  AssignPrefectDutyDto,
  CreateUniversityApplicationDto,
  UpdateUniversityApplicationDto,
  CreateCareerAssessmentDto,
  RegisterSubjectCombinationDto,
  WithdrawSubjectCombinationDto,
} from '../dto/institution.dto';

@Injectable()
export class SecondaryService {
  constructor(
    private prefect: SecondaryPrefectService,
    private university: SecondaryUniversityService,
    private subjectCombination: SecondarySubjectCombinationService,
  ) {}

  getFormStreams(userId: string) {
    return this.prefect.getFormStreams(userId);
  }
  getFormRankings(u: string, f?: number, s?: string, t?: number, a?: string) {
    return this.prefect.getFormRankings(u, f, s, t, a);
  }
  getSubjectCombinations(userId: string) {
    return this.prefect.getSubjectCombinations(userId);
  }
  createSubjectCombination(userId: string, data: CreateSubjectCombinationDto) {
    return this.prefect.createSubjectCombination(userId, data);
  }
  getPrefectBoard(userId: string) {
    return this.prefect.getPrefectBoard(userId);
  }
  appointPrefect(userId: string, data: AppointPrefectDto) {
    return this.prefect.appointPrefect(userId, data);
  }
  removePrefect(userId: string, id: string) {
    return this.prefect.removePrefect(userId, id);
  }
  getPrefectDutyRoster(userId: string) {
    return this.prefect.getPrefectDutyRoster(userId);
  }
  assignPrefectDuty(userId: string, data: AssignPrefectDutyDto) {
    return this.prefect.assignPrefectDuty(userId, data);
  }

  getUniversityApplications(
    userId: string,
    studentId?: string,
    status?: string,
  ) {
    return this.university.getUniversityApplications(userId, studentId, status);
  }
  createUniversityApplication(
    userId: string,
    data: CreateUniversityApplicationDto,
  ) {
    return this.university.createUniversityApplication(userId, data);
  }
  updateUniversityApplication(
    userId: string,
    id: string,
    data: UpdateUniversityApplicationDto,
  ) {
    return this.university.updateUniversityApplication(userId, id, data);
  }
  getCareerAssessments(userId: string, studentId: string) {
    return this.university.getCareerAssessments(userId, studentId);
  }
  createCareerAssessment(userId: string, data: CreateCareerAssessmentDto) {
    return this.university.createCareerAssessment(userId, data);
  }
  getStudentSubjectRegistrations(userId: string, studentId?: string) {
    return this.subjectCombination.getStudentSubjectRegistrations(
      userId,
      studentId,
    );
  }
  registerSubjectCombination(
    userId: string,
    data: RegisterSubjectCombinationDto,
  ) {
    return this.subjectCombination.registerSubjectCombination(userId, data);
  }
  withdrawSubjectCombination(
    userId: string,
    data: WithdrawSubjectCombinationDto,
  ) {
    return this.subjectCombination.withdrawSubjectCombination(userId, data);
  }
}
