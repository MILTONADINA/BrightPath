import { Module } from '@nestjs/common';
import { RecordBoundariesReportCardIssueReadService } from './report-card-issue-read.service';
import { RecordBoundariesReportCardIssuesController } from './report-card-issues.controller';
import { RecordBoundariesReportCardIssuesService } from './report-card-issues.service';

/**
 * Feature 31 report-card issues and reissues (US-31.7). Separate from the
 * legacy academic/report-cards PDF stream, which issues nothing and keeps no
 * lineage. PrismaService comes from the global PrismaModule.
 */
@Module({
  controllers: [RecordBoundariesReportCardIssuesController],
  providers: [
    RecordBoundariesReportCardIssuesService,
    RecordBoundariesReportCardIssueReadService,
  ],
})
export class RecordBoundariesReportCardIssuesModule {}
