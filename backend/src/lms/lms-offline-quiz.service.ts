import { Inject, Injectable, Logger } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  containsProtectedQuizData,
  offlineQuizVerdict,
  type LmsOfflineProfile,
} from '../common/graph-lms-offline-experience-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { quizProofKindsInForce } from './governed-records/lms-governed-in-force.helper';
import type { LmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineCapabilityService } from './lms-offline-capability.service';
import { deniedAudit, resourceNotFound } from './lms-offline-experience.helper';
import { LMS_OFFLINE_PROFILE } from './lms-offline-profile';

const OPERATION = 'lms.offline.quiz.package';

/**
 * Port onto the quiz model (BPB-LMS-QUIZ-MODEL owns attempts, timing and the
 * answer-key partition). No implementation exists in this feature, so the
 * default source has no package and every request stays online-only.
 */
export interface LmsOfflineQuizSource {
  learnerProjection(
    tenantId: string,
    organizationId: string,
    quizId: string,
  ): Promise<Record<string, unknown> | null>;
}

export const LMS_OFFLINE_QUIZ_SOURCE = Symbol('LMS_OFFLINE_QUIZ_SOURCE');

export const noOfflineQuizSource: LmsOfflineQuizSource = {
  learnerProjection: () => Promise.resolve(null),
};

export function quizUnavailable(reason: string): DomainException {
  return new DomainException(
    ErrorCode.LMS_OFFLINE_QUIZ_UNAVAILABLE,
    'This quiz needs a connection. Continue it online when you are connected.',
    { recovery: 'continue_online_when_connected', reason },
  );
}

/**
 * Offline quiz packages (FR-002). The proof gate runs before any quiz read:
 * without every profile-listed proof receipt the quiz is online-only with a
 * connected recovery path. With proofs, a package that serializes any
 * answer-key field is contained (refused and signalled), never served.
 */
@Injectable()
export class LmsOfflineQuizService {
  private readonly logger = new Logger(LmsOfflineQuizService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: LmsOfflineCapabilityService,
    @Inject(LMS_OFFLINE_PROFILE) private readonly profile: LmsOfflineProfile,
    @Inject(LMS_OFFLINE_QUIZ_SOURCE)
    private readonly source: LmsOfflineQuizSource,
  ) {}

  async offlinePackage(
    actor: LmsOfflineActor,
    quizId: string,
    organizationId: string,
  ): Promise<Record<string, unknown>> {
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
    const proofs = await this.prisma.lms_offline_quiz_proofs.findMany({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        profile_id: this.profile.id,
      },
      select: { proof_kind: true },
      take: 100,
    });
    // A stored proof counts only while the published record in force says so.
    const inForce = await quizProofKindsInForce(
      this.prisma,
      actor.tenantId,
      organizationId,
      this.profile.id,
    );
    const verdict = offlineQuizVerdict(
      this.profile,
      proofs
        .map((p) => p.proof_kind)
        .filter((kind) => inForce.some((recorded) => recorded === kind)),
    );
    if (!verdict.available) {
      this.logger.warn('quiz_offline_refused reason=proofs_missing');
      throw quizUnavailable('proofs_missing');
    }
    const projection = await this.source.learnerProjection(
      actor.tenantId,
      organizationId,
      quizId,
    );
    if (!projection) throw quizUnavailable('package_unavailable');
    if (containsProtectedQuizData(projection)) {
      this.logger.error(`signal=quiz_package_leakage quiz=${quizId}`);
      throw quizUnavailable('package_contained');
    }
    return projection;
  }
}
