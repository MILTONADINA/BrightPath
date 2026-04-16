import { Module } from '@nestjs/common';
import { EntitlementsController } from './entitlements.controller';
import { PlanTemplatesController } from './plan-templates.controller';
import { EntitlementsService } from './entitlements.service';
import { EntitlementsQuotaService } from './entitlements-quota.service';
import { EntitlementsPlansService } from './entitlements-plans.service';
import { SupabaseModule } from '../supabase/supabase.module';
import { PrismaModule } from '../prisma/prisma.module';

@Module({
  imports: [SupabaseModule, PrismaModule],
  controllers: [EntitlementsController, PlanTemplatesController],
  providers: [EntitlementsService, EntitlementsQuotaService, EntitlementsPlansService],
  exports: [EntitlementsService],
})
export class EntitlementsModule {}
