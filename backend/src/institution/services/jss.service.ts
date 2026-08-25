import { Injectable } from '@nestjs/common';
import type {
  ActorOrganizationScope,
  ActorRoleRow,
} from '../../common/organization-scope.helper';
import { JssAssessmentsService } from './jss-assessments.service';
import { JssClubsService } from './jss-clubs.service';
import {
  CreateClubDto,
  UpdateClubDto,
  LeaveClubDto,
  JoinClubDto,
  CreatePracticalAssessmentDto,
  RecordPracticalScoreDto,
  CreateCareerActivityDto,
  RecordCareerInterestDto,
} from '../dto/institution.dto';

@Injectable()
export class JssService {
  constructor(
    private assessmentsSvc: JssAssessmentsService,
    private clubsSvc: JssClubsService,
  ) {}

  // ===== Practical Assessments =====
  findAllAssessments(userId: string, subject?: string) {
    return this.assessmentsSvc.findAllAssessments(userId, subject);
  }
  createAssessment(userId: string, data: CreatePracticalAssessmentDto) {
    return this.assessmentsSvc.createAssessment(userId, data);
  }
  getScores(userId: string, assessmentId?: string, studentId?: string) {
    return this.assessmentsSvc.getScores(userId, assessmentId, studentId);
  }
  recordScore(userId: string, data: RecordPracticalScoreDto, roles?: string[]) {
    return this.assessmentsSvc.recordScore(userId, data, roles);
  }

  // ===== Career Exploration =====
  findAllCareerActivities(userId: string, category?: string) {
    return this.assessmentsSvc.findAllCareerActivities(userId, category);
  }
  createCareerActivity(userId: string, data: CreateCareerActivityDto) {
    return this.assessmentsSvc.createCareerActivity(userId, data);
  }
  getCareerInterests(
    userId: string,
    studentId?: string,
    authorizedRoleRows?: ActorRoleRow[],
  ) {
    return this.assessmentsSvc.getCareerInterests(
      userId,
      studentId,
      authorizedRoleRows,
    );
  }
  recordCareerInterest(
    userId: string,
    data: RecordCareerInterestDto,
    authorizedRoleRows?: ActorRoleRow[],
  ) {
    return this.assessmentsSvc.recordCareerInterest(
      userId,
      data,
      authorizedRoleRows,
    );
  }

  // ===== Clubs =====
  getClubs(
    userId: string,
    category?: string,
    page?: number,
    limit?: number,
    search?: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.clubsSvc.getClubs(userId, category, page, limit, search, scope);
  }
  getClubMemberships(
    userId: string,
    clubId?: string,
    studentId?: string,
    scope?: ActorOrganizationScope,
  ) {
    return this.clubsSvc.getClubMemberships(userId, clubId, studentId, scope);
  }
  joinClub(userId: string, data: JoinClubDto, scope?: ActorOrganizationScope) {
    return this.clubsSvc.joinClub(userId, data, scope);
  }
  createClub(
    userId: string,
    data: CreateClubDto,
    scope?: ActorOrganizationScope,
  ) {
    return this.clubsSvc.createClub(userId, data, scope);
  }
  updateClub(
    userId: string,
    clubId: string,
    data: UpdateClubDto,
    scope?: ActorOrganizationScope,
  ) {
    return this.clubsSvc.updateClub(userId, clubId, data, scope);
  }
  deleteClub(userId: string, clubId: string, scope?: ActorOrganizationScope) {
    return this.clubsSvc.deleteClub(userId, clubId, scope);
  }
  leaveClub(
    userId: string,
    data: LeaveClubDto,
    scope?: ActorOrganizationScope,
  ) {
    return this.clubsSvc.leaveClub(userId, data, scope);
  }
  getSubjectPathways(
    userId: string,
    page?: number,
    limit?: number,
    scope?: ActorOrganizationScope,
  ) {
    return this.clubsSvc.getSubjectPathways(userId, page, limit, scope);
  }
}
