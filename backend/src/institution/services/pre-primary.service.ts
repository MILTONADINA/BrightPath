import { Injectable } from '@nestjs/common';
import { PrePrimaryAssessmentsService } from './pre-primary-assessments.service';
import { PrePrimaryMilestonesService } from './pre-primary-milestones.service';
import { PrePrimaryLogsService } from './pre-primary-logs.service';
import {
  CreateActivityAssessmentDto,
  RecordMilestoneProgressDto,
  CreateDailyReportDto,
  RecordFeedingLogDto,
  RecordNapLogDto,
  RecordToiletLogDto,
} from '../dto/institution.dto';

@Injectable()
export class PrePrimaryService {
  constructor(
    private assessments: PrePrimaryAssessmentsService,
    private milestones: PrePrimaryMilestonesService,
    private logs: PrePrimaryLogsService,
  ) {}

  findAll(userId: string, studentId?: string) {
    return this.assessments.findAll(userId, studentId);
  }
  create(userId: string, data: CreateActivityAssessmentDto) {
    return this.assessments.create(userId, data);
  }
  getStats(userId: string) {
    return this.assessments.getStats(userId);
  }
  getActiveStudents(userId: string) {
    return this.assessments.getActiveStudents(userId);
  }

  getMilestones(userId: string, domain?: string) {
    return this.milestones.getMilestones(userId, domain);
  }
  getMilestoneProgress(userId: string, studentId: string) {
    return this.milestones.getMilestoneProgress(userId, studentId);
  }
  recordMilestoneProgress(userId: string, data: RecordMilestoneProgressDto) {
    return this.milestones.recordMilestoneProgress(userId, data);
  }

  getDailyReports(userId: string, studentId?: string, date?: string) {
    return this.logs.getDailyReports(userId, studentId, date);
  }
  getDailyReportStats(userId: string, date?: string) {
    return this.assessments.getDailyReportStats(userId, date);
  }
  createDailyReport(userId: string, data: CreateDailyReportDto) {
    return this.logs.createDailyReport(userId, data);
  }
  recordFeedingLog(userId: string, data: RecordFeedingLogDto) {
    return this.logs.recordFeedingLog(userId, data);
  }
  getFeedingLogs(userId: string, studentId: string, date?: string) {
    return this.logs.getFeedingLogs(userId, studentId, date);
  }
  getNapLogs(userId: string, studentId: string, date?: string) {
    return this.logs.getNapLogs(userId, studentId, date);
  }
  recordNapLog(userId: string, data: RecordNapLogDto) {
    return this.logs.recordNapLog(userId, data);
  }
  recordToiletLog(userId: string, data: RecordToiletLogDto) {
    return this.logs.recordToiletLog(userId, data);
  }
  getToiletLogs(
    userId: string,
    studentId: string,
    startDate?: string,
    endDate?: string,
  ) {
    return this.logs.getToiletLogs(userId, studentId, startDate, endDate);
  }
}
