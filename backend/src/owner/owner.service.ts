import { Injectable } from '@nestjs/common';
import { OwnerSchoolsService } from './owner-schools.service';
import { OwnerNetworkService } from './owner-network.service';
import { OwnerAnalyticsService } from './owner-analytics.service';
import { OwnerDashboardService } from './owner-dashboard.service';
import { OwnerAggregatedReportService } from './owner-aggregated-report.service';
import { OwnerContextService } from './owner-context.service';
import type { CreateInstitutionDto } from './dto/create-institution.dto';
import type { CreateSchoolDto } from './dto/create-school.dto';
import type { UpdateSchoolDto } from './dto/update-school.dto';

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

  createInstitution(data: CreateInstitutionDto, parentTenantId: string) {
    return this.networkSvc.createInstitution(data, parentTenantId);
  }

  // ========== SCHOOLS CRUD ==========

  createSchool(
    organizationId: string,
    tenantId: string,
    data: CreateSchoolDto,
    actorUserId: string,
    operationKey: string,
  ) {
    return this.schoolsSvc.createSchool(
      organizationId,
      tenantId,
      data,
      actorUserId,
      operationKey,
    );
  }

  findSchoolProvisioning(
    organizationId: string,
    tenantId: string,
    actorUserId: string,
    operationKey: string,
    data: CreateSchoolDto,
  ) {
    return this.schoolsSvc.findSchoolProvisioning(
      organizationId,
      tenantId,
      actorUserId,
      operationKey,
      data,
    );
  }

  updateSchool(schoolId: string, data: UpdateSchoolDto, tenantId: string) {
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
  getSchoolComparison(
    tenantId: string,
    dateRange?: { start: string; end: string },
    actorUserId?: string,
  ) {
    return this.analyticsSvc.getSchoolComparison(
      tenantId,
      dateRange,
      actorUserId,
    );
  }

  getSharedResources(_tenantId: string): unknown[] {
    return [];
  }
  getOwnerContext(userId: string, tenantId?: string) {
    return this.contextSvc.getOwnerContext(userId, tenantId);
  }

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

  getAggregatedReport(
    tenantId: string,
    dateRange?: { start: string; end: string },
    actorUserId?: string,
  ) {
    return this.aggregatedReportSvc.getAggregatedReport(
      tenantId,
      dateRange,
      actorUserId,
    );
  }

  getSchoolsWithPrincipals(tenantId: string) {
    return this.dashboardSvc.getSchoolsWithPrincipals(tenantId);
  }
}
