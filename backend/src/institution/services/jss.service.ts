import { Injectable } from '@nestjs/common';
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
  getCareerInterests(userId: string, studentId?: string) {
    return this.assessmentsSvc.getCareerInterests(userId, studentId);
  }
  recordCareerInterest(userId: string, data: RecordCareerInterestDto) {
    return this.assessmentsSvc.recordCareerInterest(userId, data);
  }

  // ===== Clubs =====
  getClubs(userId: string, category?: string) {
    return this.clubsSvc.getClubs(userId, category);
  }
  getClubMemberships(userId: string, clubId?: string, studentId?: string) {
    return this.clubsSvc.getClubMemberships(userId, clubId, studentId);
  }
  joinClub(userId: string, data: JoinClubDto) {
    return this.clubsSvc.joinClub(userId, data);
  }
  createClub(userId: string, data: CreateClubDto) {
    return this.clubsSvc.createClub(userId, data);
  }
  updateClub(userId: string, clubId: string, data: UpdateClubDto) {
    return this.clubsSvc.updateClub(userId, clubId, data);
  }
  deleteClub(userId: string, clubId: string) {
    return this.clubsSvc.deleteClub(userId, clubId);
  }
  leaveClub(userId: string, data: LeaveClubDto) {
    return this.clubsSvc.leaveClub(userId, data);
  }
  getSubjectPathways(userId: string) {
    return this.clubsSvc.getSubjectPathways(userId);
  }
}
