import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { GovernedRecords } from '../../release-control/governed/governed-records.service';
import { SupabaseModule } from '../../supabase/supabase.module';
import { EvidenceHoldsController } from './governed-evidence-holds.controller';
import { EvidenceHoldsService } from './governed-evidence-holds.service';

/**
 * Feature 55 GR-07. SCHOOL_RECORD_AUTHORITY is deliberately unbound: the
 * service then refuses everyone. Importing this module into the application
 * belongs to the module-registration owner.
 */
@Module({
  imports: [PrismaModule, SupabaseModule],
  controllers: [EvidenceHoldsController],
  providers: [GovernedRecords, EvidenceHoldsService],
})
export class EvidenceHoldsModule {}
