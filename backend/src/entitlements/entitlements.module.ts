import { Module } from '@nestjs/common';
import { EntitlementsController } from './entitlements.controller';
import { EntitlementsQuotaController } from './entitlements-quota.controller';
import { EntitlementsSubscriptionController } from './entitlements-subscription.controller';
import { PlanTemplatesController } from './plan-templates.controller';
import { PlanTemplatesService } from './plan-templates.service';
import { EntitlementsService } from './entitlements.service';
import { EntitlementsQuotaService } from './entitlements-quota.service';
import { EntitlementsPlansService } from './entitlements-plans.service';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';
import { SupabaseModule } from '../supabase/supabase.module';
import { PrismaModule } from '../prisma/prisma.module';
import { FeatureEntitlementGuard } from './feature-entitlement.guard';

@Module({
  imports: [SupabaseModule, PrismaModule],
  controllers: [
    EntitlementsController,
    EntitlementsQuotaController,
    EntitlementsSubscriptionController,
    PlanTemplatesController,
  ],
  providers: [
    EntitlementsService,
    EntitlementsQuotaService,
    EntitlementsPlansService,
    PlanTemplatesService,
    SubscriptionCacheService,
    FeatureEntitlementGuard,
  ],
  exports: [EntitlementsService, FeatureEntitlementGuard],
})
export class EntitlementsModule {}
