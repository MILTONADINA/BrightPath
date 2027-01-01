import { Module } from '@nestjs/common';
import { ReportCardReleaseController } from './report-card-release.controller';
import { ReportCardReleaseGuard } from './report-card-release.guard';
import { ReportCardReleaseReadService } from './report-card-release.read.service';
import { ReportCardReleaseService } from './report-card-release.service';

/** Feature 31 US-31.8. PrismaService comes from the global PrismaModule. */
@Module({
  controllers: [ReportCardReleaseController],
  providers: [
    ReportCardReleaseGuard,
    ReportCardReleaseService,
    ReportCardReleaseReadService,
  ],
})
export class ReportCardReleaseModule {}
