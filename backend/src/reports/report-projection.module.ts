import { Module, type OnModuleInit } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { ReportProjectionController } from './report-projection.controller';
import { registerBuiltInReportProjections } from './report-projection.definitions';
import { ReportProjectionService } from './report-projection.service';

/** Feature 37 FR-011 / FR-012: GET /reports/:projection. */
@Module({
  imports: [PrismaModule],
  controllers: [ReportProjectionController],
  providers: [ReportProjectionService],
})
export class ReportProjectionModule implements OnModuleInit {
  onModuleInit(): void {
    registerBuiltInReportProjections();
  }
}
