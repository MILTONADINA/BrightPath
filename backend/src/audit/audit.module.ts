import { Module, Global } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditSearchService } from './audit-search.service';
import { AuditController } from './audit.controller';
import { PrismaModule } from '../prisma/prisma.module';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [AuditController],
  providers: [AuditService, AuditSearchService],
  exports: [AuditService],
})
export class AuditModule {}
