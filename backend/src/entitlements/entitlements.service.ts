import { Injectable } from '@nestjs/common';
import { EntitlementsQuotaService } from './entitlements-quota.service';
import { EntitlementsPlansService } from './entitlements-plans.service';
import { TenantOfferAvailabilityDto } from './dto/tenant-offer-availability.dto';

export interface QuotaStatus {
  allowed: boolean;
  unlimited: boolean;
  limit?: number;
  current?: number;
  available?: number;
  percentUsed?: number;
  reason?: string;
  period_end?: string;
}

export interface Entitlement {
  feature_key: string;
  is_enabled: boolean;
  limit_value: number | null;
}

@Injectable()
export class EntitlementsService {
  constructor(
    private readonly quota: EntitlementsQuotaService,
    private readonly plans: EntitlementsPlansService,
  ) {}

  // --- Quota / usage ---
  getTenantEntitlements(tenantId: string) {
    return this.plans.getTenantEntitlements(tenantId);
  }
  /** Enforcement entry point for creation flows — throws 403 when over cap. */
  enforceQuotaForCreate(
    tenantId: string,
    counterKey: string,
    increment = 1,
    userId: string | null = null,
  ) {
    return this.quota.enforceQuotaForCreate(
      tenantId,
      counterKey,
      increment,
      userId,
    );
  }

  checkQuotaAvailable(
    tenantId: string,
    counterKey: string,
    increment?: number,
  ) {
    return this.quota.checkQuotaAvailable(tenantId, counterKey, increment);
  }
  incrementUsage(tenantId: string, counterKey: string, incrementBy?: number) {
    return this.quota.incrementUsage(tenantId, counterKey, incrementBy);
  }
  incrementUsageRequired(
    tenantId: string,
    counterKey: string,
    incrementBy?: number,
  ) {
    return this.quota.incrementUsageRequired(tenantId, counterKey, incrementBy);
  }
  getCurrentUsage(tenantId: string, counterKey: string) {
    return this.quota.getCurrentUsage(tenantId, counterKey);
  }
  logEntitlementDenial(
    tenantId: string,
    userId: string | null,
    featureKey: string,
    denialReason: string,
    requestedAction?: string,
    metadata?: Record<string, unknown>,
  ) {
    return this.quota.logEntitlementDenial(
      tenantId,
      userId,
      featureKey,
      denialReason,
      requestedAction,
      metadata,
    );
  }

  // --- Plans / subscriptions ---
  getCommercialOffers(tenantId: string): Promise<TenantOfferAvailabilityDto> {
    return this.plans.getCommercialOffers(tenantId);
  }
  getActivePlans() {
    return this.plans.getActivePlans();
  }
  getPlanFeatures(planId: string) {
    return this.plans.getPlanFeatures(planId);
  }
  getTenantSubscription(tenantId: string) {
    return this.plans.getTenantSubscription(tenantId);
  }
  subscribeToPlan(tenantId: string, planId: string, startTrial?: boolean) {
    return this.plans.subscribeToPlan(tenantId, planId, startTrial);
  }
  cancelSubscription(tenantId: string) {
    return this.plans.cancelSubscription(tenantId);
  }
}
