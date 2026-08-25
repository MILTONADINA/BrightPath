import { Injectable } from '@nestjs/common';
import { TvetIndustryService } from './tvet-industry.service';
import { TvetTradesService } from './tvet-trades.service';
import { TvetStatsService } from './tvet-stats.service';
import { TvetPageQuery } from './tvet-catalog-pagination.helper';
import {
  MISSING_TVET_ACTOR,
  TvetOrganizationCaller,
} from './tvet-organization-scope.helper';

// TvetIndustryFacade — thin facade delegating trades, partners, and stats
// sub-domains to focused sub-services. Split out of TvetService (Q-10).
@Injectable()
export class TvetIndustryFacade {
  constructor(
    private readonly industry: TvetIndustryService,
    private readonly trades: TvetTradesService,
    private readonly stats: TvetStatsService,
  ) {}

  // ---- TRADES ----
  getTrades(tenantId: string, page?: TvetPageQuery) {
    return this.trades.getTrades(tenantId, page);
  }
  getTradeById(id: string, tenantId: string) {
    return this.trades.getTradeById(id, tenantId);
  }
  createTrade(
    tenantId: string,
    data: {
      name: string;
      code: string;
      trade_category?: string;
      description?: string;
    },
  ) {
    return this.trades.createTrade(tenantId, data);
  }
  updateTrade(
    id: string,
    tenantId: string,
    data: {
      name?: string;
      code?: string;
      trade_category?: string;
      description?: string;
      is_active?: boolean;
    },
  ) {
    return this.trades.updateTrade(id, tenantId, data);
  }
  deleteTrade(id: string, tenantId: string) {
    return this.trades.deleteTrade(id, tenantId);
  }

  // ---- PARTNERS ----
  getPartners(tenantId: string, page?: TvetPageQuery) {
    return this.industry.getPartners(tenantId, page);
  }
  getPartnerById(id: string, tenantId: string) {
    return this.industry.getPartnerById(id, tenantId);
  }
  createPartner(
    tenantId: string,
    data: {
      company_name: string;
      industry_sector?: string;
      contact_person?: string;
      contact_email?: string;
      contact_phone?: string;
      city?: string;
      max_attachment_slots?: number;
    },
  ) {
    return this.industry.createPartner(tenantId, data);
  }
  updatePartner(
    id: string,
    tenantId: string,
    data: {
      company_name?: string;
      industry_sector?: string;
      contact_person?: string;
      contact_email?: string;
      contact_phone?: string;
      city?: string;
      max_attachment_slots?: number;
      is_active?: boolean;
    },
  ) {
    return this.industry.updatePartner(id, tenantId, data);
  }
  deletePartner(id: string, tenantId: string) {
    return this.industry.deletePartner(id, tenantId);
  }
  getPlacements(
    tenantId: string,
    status?: string,
    page?: TvetPageQuery,
    caller?: TvetOrganizationCaller,
  ) {
    return this.industry.getPlacements(tenantId, status, page, caller);
  }

  // ---- STATS ----
  getTvetStats(tenantId: string, actorUserId = MISSING_TVET_ACTOR) {
    return this.stats.getTvetStats(tenantId, actorUserId);
  }
  getPrincipalStats(tenantId: string, actorUserId = MISSING_TVET_ACTOR) {
    return this.stats.getPrincipalStats(tenantId, actorUserId);
  }
  getLiaisonStats(tenantId: string, actorUserId = MISSING_TVET_ACTOR) {
    return this.stats.getLiaisonStats(tenantId, actorUserId);
  }
  getHodStats(tenantId: string, actorUserId = MISSING_TVET_ACTOR) {
    return this.stats.getHodStats(tenantId, actorUserId);
  }
  getWorkshopStats(tenantId: string, actorUserId = MISSING_TVET_ACTOR) {
    return this.stats.getWorkshopStats(tenantId, actorUserId);
  }
  getInstructorAssignedUnits(tenantId: string, userId: string) {
    return this.stats.getInstructorAssignedUnits(tenantId, userId);
  }
  getPendingAssessmentsCount(tenantId: string, assessorId: string) {
    return this.stats.getPendingAssessmentsCount(tenantId, assessorId);
  }
  getInstructorTraineeCount(tenantId: string, assessorId: string) {
    return this.stats.getInstructorTraineeCount(tenantId, assessorId);
  }
  getPendingLogbooksCount(tenantId: string, userId?: string) {
    return this.stats.getPendingLogbooksCount(tenantId, userId);
  }
  getCompetencyPassRates(tenantId: string, actorUserId = MISSING_TVET_ACTOR) {
    return this.stats.getCompetencyPassRates(tenantId, actorUserId);
  }
  getInstructorWorkload(tenantId: string) {
    return this.stats.getInstructorWorkload(tenantId);
  }
}
