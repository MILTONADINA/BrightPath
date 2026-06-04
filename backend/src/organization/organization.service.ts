import { Injectable } from '@nestjs/common';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { InitializeOrgDto } from './dto/initialize-org.dto';
import {
  OrganizationMetricsService,
  OrgMetrics,
  TenantOnboarding,
} from './organization-metrics.service';
import { OrganizationOnboardingService } from './organization-onboarding.service';
import { OrganizationOnboardingReadService } from './organization-onboarding-read.service';
import { OrganizationInitService } from './organization-init.service';

// Re-export interfaces for backwards compatibility
export type {
  OrgMetrics,
  TenantOnboarding,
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

  async getTenantOnboardingStatus(): Promise<TenantOnboarding[]> {
    return this.metricsService.getTenantOnboardingStatus();
  }

  async getOrganizationById(tenantId: string) {
    return this.metricsService.getOrganizationById(tenantId);
  }

  async getSchoolBasic(tenantId: string, schoolId: string) {
    return this.metricsService.getSchoolBasic(tenantId, schoolId);
  }

  // ── Onboarding State ─────────────────────────────────────────────────
  async getUserOnboardingState(userId: string, persona = 'school_admin') {
    return this.onboardingReadService.getUserOnboardingState(userId, persona);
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
  ) {
    return this.onboardingService.updateOnboardingState(userId, data, tenantId);
  }

  async completeOnboarding(userId: string, persona = 'school_admin') {
    return this.onboardingService.completeOnboarding(userId, persona);
  }

  async trackOnboardingEvent(
    userId: string,
    eventType: string,
    stepName: string,
    metadata: Record<string, unknown>,
  ) {
    return this.onboardingService.trackOnboardingEvent(
      userId,
      eventType,
      stepName,
      metadata,
    );
  }

  // ── Init ─────────────────────────────────────────────────────────────
  async initializeOrganization(
    dto: InitializeOrgDto,
    userId: string,
    userEmail: string,
    fullName: string,
  ) {
    return this.initService.initializeOrganization(
      dto,
      userId,
      userEmail,
      fullName,
    );
  }
}
