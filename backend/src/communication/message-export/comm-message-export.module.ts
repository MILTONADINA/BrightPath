import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { CommMessageExportGuard } from './comm-message-export-authority.helper';
import { CommMessageExportApprovalService } from './comm-message-export-approval.service';
import { CommMessageExportContentService } from './comm-message-export-content.service';
import { CommMessageExportController } from './comm-message-export.controller';
import { CommMessageExportPolicy } from './comm-message-export.policy';
import { CommMessageExportService } from './comm-message-export.service';

@Module({
  imports: [PrismaModule],
  controllers: [CommMessageExportController],
  providers: [
    CommMessageExportGuard,
    CommMessageExportPolicy,
    CommMessageExportService,
    CommMessageExportContentService,
    CommMessageExportApprovalService,
  ],
})
export class CommMessageExportModule {}
