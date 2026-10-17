import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsAccessContext } from './analytics-access-scope.helper';
import { buildAttendanceReportDataset } from './attendance-report-dataset.helper';
import { buildClassPerformanceReportDataset } from './class-performance-report-dataset.helper';
import {
  AttendanceReportQueryDto,
  ClassPerformanceReportQueryDto,
} from './dto/report-dataset-query.dto';

@Injectable()
export class ReportDatasetsService {
  constructor(private readonly prisma: PrismaService) {}

  attendance(context: AnalyticsAccessContext, query: AttendanceReportQueryDto) {
    return buildAttendanceReportDataset(this.prisma, context, query);
  }

  classPerformance(
    context: AnalyticsAccessContext,
    query: ClassPerformanceReportQueryDto,
  ) {
    return buildClassPerformanceReportDataset(this.prisma, context, query);
  }
}
