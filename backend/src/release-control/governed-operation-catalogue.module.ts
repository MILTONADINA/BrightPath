import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { GovernedRecords } from './governed/governed-records.service';
import { OperationCatalogueEntriesController } from './governed-operation-catalogue.controller';
import { OperationCatalogueEntriesService } from './governed-operation-catalogue.service';

/**
 * Feature 55 GR-08. PLATFORM_OPERATOR_AUTHORITY and COMPILED_OPERATION_SOURCE
 * are deliberately unbound: every operator and every operation is refused.
 */
@Module({
  imports: [PrismaModule],
  controllers: [OperationCatalogueEntriesController],
  providers: [GovernedRecords, OperationCatalogueEntriesService],
})
export class OperationCatalogueEntriesModule {}
