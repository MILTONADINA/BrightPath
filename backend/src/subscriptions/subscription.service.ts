import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { NotificationService } from '../notifications/notification.service';
import { SubscriptionStatusService } from './subscription-status.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';

export const SubscriptionStatus = {
  ACTIVE: 'active',
  TRIAL: 'trial',
  TRIALING: 'trialing',
  PAST_DUE: 'past_due',
  SUSPENDED: 'suspended',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired',
} as const;

export type SubscriptionStatusType =
  (typeof SubscriptionStatus)[keyof typeof SubscriptionStatus];

export interface SubscriptionStatusResult {
  tenantId: string;
  status: string;
  planId: string | null;
  currentPeriodEnd: Date | null;
  trialEndsAt: Date | null;
  cancelAtPeriodEnd: boolean;
  daysPastDue: number;
}

@Injectable()
export class SubscriptionService {
  constructor(
    private readonly statusService: SubscriptionStatusService,
    private readonly lifecycleService: SubscriptionLifecycleService,
  ) {}

  checkSubscriptionStatus(tenantId: string): Promise<SubscriptionStatusResult> {
    return this.statusService.checkSubscriptionStatus(tenantId);
  }

  handleExpiration(): Promise<void> {
    return this.lifecycleService.handleExpiration();
  }

  invalidateTenantCache(tenantId: string): Promise<void> {
    return this.statusService.invalidateTenantCache(tenantId);
  }
}
