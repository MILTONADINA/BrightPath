import { Injectable } from '@nestjs/common';
import { SecondaryPrefectService } from './secondary-prefect.service';
import { SecondaryUniversityService } from './secondary-university.service';
import { SecondaryCareerAssessmentService } from './secondary-career-assessment.service';
import { SecondaryCareerListService } from './secondary-career-list.service';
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
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';

@Injectable()
export class SecondaryService {
  constructor(
    private prefect: SecondaryPrefectService,
    private university: SecondaryUniversityService,
    private careerAssessment: SecondaryCareerAssessmentService,
    private careerList: SecondaryCareerListService,
    private subjectCombination: SecondarySubjectCombinationService,
  ) {}

  getFormStreams(userId: string, granted?: ActorOrganizationScope) {
    return this.prefect.getFormStreams(userId, granted);
  }
  getFormRankings(u: string, f?: number, s?: string, t?: number, a?: string) {
    return this.prefect.getFormRankings(u, f, s, t, a);
  }
  getSubjectCombinations(userId: string, granted?: ActorOrganizationScope) {
    return this.prefect.getSubjectCombinations(userId, granted);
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
    rolesOverride?: string[],
  ) {
    return this.university.getUniversityApplications(
      userId,
      studentId,
      status,
      rolesOverride,
    );
  }
  createUniversityApplication(
    userId: string,
    data: CreateUniversityApplicationDto,
    rolesOverride?: string[],
  ) {
    return this.university.createUniversityApplication(
      userId,
      data,
      rolesOverride,
    );
  }
  updateUniversityApplication(
    userId: string,
    id: string,
    data: UpdateUniversityApplicationDto,
    rolesOverride?: string[],
  ) {
    return this.university.updateUniversityApplication(
      userId,
      id,
      data,
      rolesOverride,
    );
  }
  getCareerAssessments(
    userId: string,
    studentId: string,
    rolesOverride?: string[],
  ) {
    return this.careerAssessment.getCareerAssessments(
      userId,
      studentId,
      rolesOverride,
    );
  }
  listCareerAssessments(userId: string, limit?: number) {
    return this.careerList.listCareerAssessments(userId, limit);
  }
  getCareerStats(userId: string) {
    return this.careerList.getCareerStats(userId);
  }
  createCareerAssessment(userId: string, data: CreateCareerAssessmentDto) {
    return this.careerAssessment.createCareerAssessment(userId, data);
  }
  getStudentSubjectRegistrations(
    userId: string,
    studentId?: string,
    rolesOverride?: string[],
  ) {
    return this.subjectCombination.getStudentSubjectRegistrations(
      userId,
      studentId,
      rolesOverride,
    );
  }
  registerSubjectCombination(
    userId: string,
    data: RegisterSubjectCombinationDto,
    rolesOverride?: string[],
  ) {
    return this.subjectCombination.registerSubjectCombination(
      userId,
      data,
      rolesOverride,
    );
  }
  withdrawSubjectCombination(
    userId: string,
    data: WithdrawSubjectCombinationDto,
    rolesOverride?: string[],
  ) {
    return this.subjectCombination.withdrawSubjectCombination(
      userId,
      data,
      rolesOverride,
    );
  }
}
