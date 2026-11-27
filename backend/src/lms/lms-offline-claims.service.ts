import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import {
  activationBlockers,
  LMS_OFFLINE_OPERATIONS,
  registerCells,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import {
  evaluateCapabilityClaim,
  evaluateJourneyMeasurement,
  type RetainedEvidence,
} from '../common/graph-lms-offline-evidence-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { evidenceFacts } from './lms-offline-claims.helper';
import { deniedAudit, resourceNotFound } from './lms-offline-experience.helper';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';
import type { LmsOfflineClaimsDto } from './dto/lms-offline-content.dto';

const OPERATION = 'release.lms.claims.read';

/**
 * Port onto retained conformance evidence (the reconciled specification and
 * retained tests). No store exists yet, so no operation has retained
 * conformance evidence and nothing is reported verified (FR-009).
 */
export interface LmsRetainedEvidenceSource {
  forProfile(profileId: string): Promise<RetainedEvidence[]>;
}

export const LMS_RETAINED_EVIDENCE_SOURCE = Symbol(
  'LMS_RETAINED_EVIDENCE_SOURCE',
);

export const noRetainedEvidenceSource: LmsRetainedEvidenceSource = {
  forProfile: () => Promise.resolve([]),
};

/**
 * Capability claims with their evidence (FR-003, FR-009, FR-011). Read-only;
 * measurement evidence is tenant-neutral control-plane data, read bounded.
 * Approved scope is the signed profile; the register's PENDING cells block
 * every activation; production readiness is never claimed here.
 */
@Injectable()
export class LmsOfflineClaimsService {
  private readonly logger = new Logger(LmsOfflineClaimsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: LmsOfflineCapabilityService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
    @Inject(LMS_RETAINED_EVIDENCE_SOURCE)
    private readonly retained: LmsRetainedEvidenceSource,
  ) {}

  async claims(
    actor: LmsOfflineActor,
    organizationId: string,
  ): Promise<LmsOfflineClaimsDto> {
    const granted = await this.capability.has(
      actor.tenantId,
      organizationId,
      actor.actorId,
      OPERATION,
    );
    if (!granted) {
      this.audit.log(deniedAudit(actor, OPERATION));
      throw resourceNotFound();
    }
    const evidence = await this.retained.forProfile(this.profile.id);
    const blockers = activationBlockers(registerCells());
    const claims = LMS_OFFLINE_OPERATIONS.map((operation) => {
      const admitted = this.profile.enabledOperations.has(operation);
      const claim = evaluateCapabilityClaim({
        operation,
        approvedInScope: admitted,
        admittedByProfile: admitted,
        evidence,
        registerBlockers: blockers,
      });
      return {
        operation,
        verified: claim.verified,
        enabled: claim.enabled,
        production_ready: claim.productionReady,
        blockers: [...claim.blockers],
      };
    });
    const rows = await this.prisma.lms_measurement_evidence.findMany({
      where: { profile_id: this.profile.id },
      orderBy: { recorded_at: 'desc' },
      take: 100,
    });
    const facts = rows.map(evidenceFacts);
    const journeys = [...new Set(facts.map((f) => f.journey))].map(
      (journey) => {
        const latest = facts.find((f) => f.journey === journey);
        const verdict = evaluateJourneyMeasurement({
          journey,
          artifactHash: latest ? latest.artifactHash : '',
          cohort: this.profile.cohort,
          thresholds: this.profile.journeyThresholds[journey] ?? null,
          evidence: facts,
        });
        if (!verdict.verified && verdict.breachSignal) {
          this.logger.warn(
            `signal=measured_journey_budget_breach journey=${journey}`,
          );
        }
        return {
          journey,
          verified: verdict.verified,
          failures: verdict.verified ? [] : [...verdict.failures],
        };
      },
    );
    return { profile_id: this.profile.id, claims, journeys };
  }
}
