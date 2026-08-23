import { Injectable } from '@nestjs/common';
import { OwnerSchoolsService } from './owner-schools.service';
import { OwnerNetworkService } from './owner-network.service';
import { OwnerAnalyticsService } from './owner-analytics.service';
import { OwnerDashboardService } from './owner-dashboard.service';
import { OwnerAggregatedReportService } from './owner-aggregated-report.service';
import { OwnerContextService } from './owner-context.service';

@Injectable()
export class OwnerService {
  constructor(
    private readonly schoolsSvc: OwnerSchoolsService,
    private readonly networkSvc: OwnerNetworkService,
    private readonly analyticsSvc: OwnerAnalyticsService,
    private readonly dashboardSvc: OwnerDashboardService,
    private readonly aggregatedReportSvc: OwnerAggregatedReportService,
    private readonly contextSvc: OwnerContextService,
  ) {}

  // ========== ORGANIZATION ==========

  findOrganization(organizationId: string, tenantId: string) {
    return this.schoolsSvc.findOrganization(organizationId, tenantId);
  }

  findOrganizations(tenantId: string) {
    return this.schoolsSvc.findOrganizations(tenantId);
  }

  findOrganizationSchools(organizationId: string, tenantId: string) {
    return this.schoolsSvc.findOrganizationSchools(organizationId, tenantId);
  }

  // ========== NETWORK STATS ==========

  getNetworkStats(tenantId: string) {
    return this.networkSvc.getNetworkStats(tenantId);
  }

  // ========== SCHOOLS DIRECTORY ==========

  findSchoolsDirectory(tenantId: string, search?: string) {
    return this.schoolsSvc.findSchoolsDirectory(tenantId, search);
  }

  findSchoolById(schoolId: string, tenantId: string) {
    return this.schoolsSvc.findSchoolById(schoolId, tenantId);
  }

  // ========== SUBSCRIPTION ==========

  getNetworkSubscription(tenantId: string) {
    return this.networkSvc.getNetworkSubscription(tenantId);
  }

  // ========== AGGREGATED METRICS ==========

  getAggregatedMetrics(
    tenantId: string,
    dateRange?: { start: string; end: string },
  ) {
    return this.analyticsSvc.getAggregatedMetrics(tenantId, dateRange);
  }

  // ========== INSTITUTIONS ==========

  getInstitutions(tenantId: string) {
    return this.networkSvc.getInstitutions(tenantId);
  }

  createInstitution(
    data: {
      name: string;
      slug?: string;
      admin_email: string;
      admin_name: string;
      plan_id?: string;
    },
    parentTenantId: string,
  ) {
    return this.networkSvc.createInstitution(data, parentTenantId);
  }

  // ========== SCHOOLS CRUD ==========

  createSchool(
    organizationId: string,
    tenantId: string,
    data: {
      name: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
    },
    actorUserId: string,
  ) {
    return this.schoolsSvc.createSchool(
      organizationId,
      tenantId,
      data,
      actorUserId,
    );
  }

  updateSchool(
    schoolId: string,
    data: {
      name?: string;
      address?: string;
      phone?: string;
      email?: string;
      type?: string;
      is_active?: boolean;
    },
    tenantId: string,
  ) {
    return this.schoolsSvc.updateSchool(schoolId, data, tenantId);
  }

  deleteSchool(schoolId: string, tenantId: string) {
    return this.schoolsSvc.deleteSchool(schoolId, tenantId);
  }

  // ========== PRINCIPAL ASSIGNMENT ==========

  getAvailablePrincipals(organizationId: string, tenantId: string) {
    return this.schoolsSvc.getAvailablePrincipals(organizationId, tenantId);
  }

  assignPrincipal(schoolId: string, userId: string, tenantId: string) {
    return this.schoolsSvc.assignPrincipal(schoolId, userId, tenantId);
  }

  invitePrincipal(
    schoolId: string,
    email: string,
    name: string,
    userId: string,
    tenantId: string,
  ) {
    return this.schoolsSvc.invitePrincipal(
      schoolId,
      email,
      name,
      userId,
      tenantId,
    );
  }
  // ========== ANALYTICS ==========
  getSchoolComparison(
    tenantId: string,
    dateRange?: { start: string; end: string },
  ) {
    return this.analyticsSvc.getSchoolComparison(tenantId, dateRange);
  }

  getSharedResources(_tenantId: string): unknown[] {
    return [];
  }
  // ========== OWNER CONTEXT ==========
  getOwnerContext(userId: string, tenantId?: string) {
    return this.contextSvc.getOwnerContext(userId, tenantId);
  }

  // ========== DASHBOARD ==========

  getDashboardSchools(
    tenantId: string,
    search?: string,
    organizationId?: string,
    actorUserId?: string,
  ) {
    return this.dashboardSvc.getDashboardSchools(
      tenantId,
      search,
      organizationId,
      actorUserId,
    );
  }

  getDashboardMetrics(tenantId: string) {
    return this.dashboardSvc.getDashboardMetrics(tenantId);
  }

  // ========== ANALYTICS AGGREGATED REPORT ==========

  getAggregatedReport(
    tenantId: string,
    dateRange?: { start: string; end: string },
  ) {
    return this.aggregatedReportSvc.getAggregatedReport(tenantId, dateRange);
  }

  // ========== SCHOOLS WITH PRINCIPALS ==========

  getSchoolsWithPrincipals(tenantId: string) {
    return this.dashboardSvc.getSchoolsWithPrincipals(tenantId);
  }
}
