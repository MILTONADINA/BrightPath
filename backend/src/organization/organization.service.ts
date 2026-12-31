import { Injectable } from '@nestjs/common';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { InitializeOrgDto } from './dto/initialize-org.dto';
import {
  OrganizationMetricsService,
  type OrgMetrics,
  type TenantOnboardingPage,
} from './organization-metrics.service';
import { OrganizationOnboardingService } from './organization-onboarding.service';
import { OrganizationOnboardingReadService } from './organization-onboarding-read.service';
import { OrganizationInitService } from './organization-init.service';
import {
  OnboardingCaller,
  OnboardingEvent,
} from '../analytics/onboarding-event-write.helper';
import { TenantOnboardingQueryDto } from './dto/tenant-onboarding-query.dto';

// Re-export interfaces for backwards compatibility
export type {
  OrgMetrics,
  TenantOnboarding,
  TenantOnboardingPage,
} from './organization-metrics.service';
export type { OrgSchool } from './organization-metrics.service';
export type { SchoolBasic } from './organization-metrics.service';

@Injectable()
export class OrganizationService {
  constructor(
    private readonly metricsService: OrganizationMetricsService,
    private readonly onboardingService: OrganizationOnboardingService,
    private readonly onboardingReadService: OrganizationOnboardingReadService,
    private readonly initService: OrganizationInitService,
  ) {}

  // ── Metrics ─────────────────────────────────────────────────────────
  async getOrgMetrics(tenantId: string): Promise<OrgMetrics> {
    return this.metricsService.getOrgMetrics(tenantId);
  }

  async getTenantOnboardingStatus(
    query?: TenantOnboardingQueryDto,
  ): Promise<TenantOnboardingPage> {
    return this.metricsService.getTenantOnboardingStatus(query);
  }

  async getOrganizationById(tenantId: string) {
    return this.metricsService.getOrganizationById(tenantId);
  }

  async getSchoolBasic(
    tenantId: string,
    schoolId: string,
    actorUserId: string,
  ) {
    return this.metricsService.getSchoolBasicForActor(
      tenantId,
      schoolId,
      actorUserId,
    );
  }

  // ── Onboarding State ─────────────────────────────────────────────────
  async getUserOnboardingState(
    userId: string,
    persona = 'school_admin',
    tenantId?: string,
    impersonationSessionId?: string,
  ) {
    return this.onboardingReadService.getUserOnboardingState(
      userId,
      persona,
      tenantId,
      impersonationSessionId,
    );
  }

  async getOrCreateOnboardingState(
    userId: string,
    tenantId?: string,
    persona = 'school_admin',
  ) {
    return this.onboardingService.getOrCreateOnboardingState(
      userId,
      tenantId,
      persona,
    );
  }

  async updateOnboardingState(
    userId: string,
    data: UpdateOnboardingStateDto,
    tenantId?: string,
    impersonationSessionId?: string,
  ) {
    return this.onboardingService.updateOnboardingState(
      userId,
      data,
      tenantId,
      impersonationSessionId,
    );
  }

  async completeOnboarding(
    userId: string,
    persona = 'school_admin',
    tenantId?: string,
    impersonationSessionId?: string,
  ) {
    return this.onboardingService.completeOnboarding(
      userId,
      persona,
      tenantId,
      impersonationSessionId,
    );
  }

  async trackOnboardingEvent(caller: OnboardingCaller, event: OnboardingEvent) {
    return this.onboardingService.trackOnboardingEvent(caller, event);
  }

  // ── Init ─────────────────────────────────────────────────────────────
  async initializeOrganization(
    dto: InitializeOrgDto,
    userId: string,
    userEmail: string,
    fullName: string,
    impersonationSessionId?: string,
  ) {
    return this.initService.initializeOrganization(
      dto,
      userId,
      userEmail,
      fullName,
      impersonationSessionId,
    );
  }
}
