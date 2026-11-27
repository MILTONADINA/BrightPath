import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  ADMISSIONS_OFFER_HISTORY_LIMIT,
  deriveDisplayState,
  evidenceChangedSinceReview,
  listLeadFollowUps,
  loadApplicationSignals,
} from './admissions-application-query-helper';
import { listApplicationPage } from './admissions-application-list.helper';
import { buildReviewerPacket } from './admissions-reviewer-packet.helper';
import {
  admissionsNotFound,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';
import {
  AdmissionsApplicationQueuePageDto,
  AdmissionsApplicationReadModelDto,
  AdmissionsLeadFollowUpHistoryPageDto,
  AdmissionsLeadFollowUpHistoryQueryDto,
  AdmissionsListApplicationsQueryDto,
  AdmissionsReviewerPacketDto,
} from './dto/list-applications.query.dto';

const APP_NOT_FOUND = 'Application not found.';

/**
 * Admissions read side (FR-003, FR-005, FR-018). Every read first asserts the exact
 * capability in the selected school (deny-by-default under OWNER-GRANT-001), then
 * predicates tenant_id AND organization_id on every query. A foreign, unknown or
 * unauthorised id answers the same RESOURCE.NOT_FOUND. Lists are keyset, <= 100.
 */
@Injectable()
export class AdmissionsApplicationQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async list(
    tenantId: string,
    actorId: string,
    query: AdmissionsListApplicationsQueryDto,
  ): Promise<AdmissionsApplicationQueuePageDto> {
    const org = query.organization_id;
    await this.scope.assert(
      tenantId,
      actorId,
      org,
      'admissions.application_read',
      'Applications not found.',
    );
    return listApplicationPage(this.prisma, tenantId, org, query);
  }

  async get(
    tenantId: string,
    actorId: string,
    applicationId: string,
    organizationId: string,
  ): Promise<AdmissionsApplicationReadModelDto> {
    await this.scope.assert(
      tenantId,
      actorId,
      organizationId,
      'admissions.application_read',
      APP_NOT_FOUND,
    );
    const app = await this.application(tenantId, organizationId, applicationId);
    const scoped = {
      tenant_id: tenantId,
      organization_id: organizationId,
      application_id: app.id,
    };
    const [signals, decision, offers] = await Promise.all([
      loadApplicationSignals(this.prisma, tenantId, organizationId, [app.id]),
      this.prisma.admission_decisions.findFirst({
        where: scoped,
        select: {
          id: true,
          outcome: true,
          decision_version: true,
          notice_state: true,
          created_at: true,
        },
      }),
      this.prisma.admission_offers.findMany({
        where: scoped,
        orderBy: [{ offer_version: 'desc' }],
        take: ADMISSIONS_OFFER_HISTORY_LIMIT,
        select: {
          id: true,
          offer_version: true,
          offer_state: true,
          terms_version: true,
          expires_at: true,
          local_deadline: true,
          superseded_at: true,
          expired_at: true,
          created_at: true,
        },
      }),
    ]);
    const s = signals.get(app.id)!;
    return {
      ...app,
      display_state: deriveDisplayState(app.state, s),
      evidence_changed_since_review: evidenceChangedSinceReview(s),
      latest_review: s.review,
      decision: decision ?? null,
      current_offer: offers[0] ?? null,
      offer_history: offers,
      capacity_reservation: s.reservation,
      offer_response: s.response,
    };
  }

  /** FR-003: minimum decision packet; needs the review capability, not the read one. */
  async reviewPacket(
    tenantId: string,
    actorId: string,
    applicationId: string,
    organizationId: string,
  ): Promise<AdmissionsReviewerPacketDto> {
    await this.scope.assert(
      tenantId,
      actorId,
      organizationId,
      'admissions.review',
      APP_NOT_FOUND,
    );
    const app = await this.application(tenantId, organizationId, applicationId);
    return buildReviewerPacket(this.prisma, tenantId, organizationId, app);
  }

  /** Lead inbox history (FR-015): every attempt with its truthful outcome. */
  async leadFollowUps(
    tenantId: string,
    actorId: string,
    leadId: string,
    query: AdmissionsLeadFollowUpHistoryQueryDto,
  ): Promise<AdmissionsLeadFollowUpHistoryPageDto> {
    await this.scope.assert(
      tenantId,
      actorId,
      query.organization_id,
      'admissions.lead_review',
      'Lead not found.',
    );
    return listLeadFollowUps(
      this.prisma,
      tenantId,
      query.organization_id,
      leadId,
      query,
      () => admissionsNotFound('Lead not found.'),
    );
  }

  private async application(
    tenantId: string,
    organizationId: string,
    id: string,
  ) {
    const app = await this.prisma.admission_applications.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
      select: {
        id: true,
        organization_id: true,
        state: true,
        version: true,
        created_at: true,
        updated_at: true,
      },
    });
    if (!app) throw admissionsNotFound(APP_NOT_FOUND);
    return app;
  }
}
