/**
 * Feature 80 FR-023.a / FR-023.b: who may record or read release evidence. A
 * platform operator the verified signed roster names for the duty, with a live
 * platform_operator grant and a provider-verified second factor of this
 * session. Never a role label, a request field or a configuration switch, and
 * never in a support session.
 */
import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { loadSessionElevation } from '../../auth/mfa-session-proof.helper';
import { operatorRefusal } from '../../auth/role-grants/authority-source.operator.helper';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from '../../auth/role-grants/authority-source.ports';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import { isImpersonatedRequest } from '../../common/request-identity';
import { PrismaService } from '../../prisma/prisma.service';

export const RELEASE_EVIDENCE_RECORD_DUTY = 'security.release_evidence.record';
export const RELEASE_EVIDENCE_READ_DUTY = 'security.release_evidence.read';

/** PROVISIONAL: a record asks a factor this fresh; a read the platform window. */
export const RECORD_PROOF_MAX_AGE_MS = 5 * 60 * 1000;

export interface DutyQuestion {
  /** The writing transaction; the grant and the factor are read through it. */
  tx?: Prisma.TransactionClient;
  /** A write path, which records the roster order (feature 30 FR-056). */
  writes?: boolean;
  /** The oldest second-factor proof accepted, below the platform window. */
  maxProofAgeMs?: number;
}

@Injectable()
export class ReleaseEvidenceDuty {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource,
    @Inject(OPERATOR_ROSTER_MARK)
    private readonly marks: OperatorRosterMarkStore,
  ) {}

  /**
   * The person, or null when the roster and the stored grant do not name them.
   * Only a holder who lacks the factor is asked to step up.
   */
  async holder(
    req: AuthenticatedRequest,
    duty: string,
    question: DutyQuestion = {},
  ): Promise<string | null> {
    const personId = req.user?.sub;
    if (!personId || isImpersonatedRequest(req)) return null;
    const { tx, writes, maxProofAgeMs } = question;
    const client = tx ?? this.prisma;
    const refusal = await operatorRefusal(
      { roster: this.roster, marks: this.marks },
      {
        personId,
        capability: duty,
        now: new Date(),
        tx: client,
        // The mark store raises in its own transaction, so the order is
        // recorded before the writing one and only read inside it. As the
        // menu projection does (FR-094), a read of the record duty gets the
        // answer a write would get; a read of the read duty does not.
        records: writes === true && tx === undefined,
        previews: writes !== true && duty === RELEASE_EVIDENCE_RECORD_DUTY,
      },
    );
    if (refusal) return null;
    const proof = await loadSessionElevation(
      client,
      personId,
      req.user.sessionId ?? null,
    );
    const stale =
      proof !== null &&
      maxProofAgeMs !== undefined &&
      Date.now() - proof.elevatedAtMs > maxProofAgeMs;
    if (!proof || stale)
      throw new StepUpRefusal(
        ErrorCode.SECURITY_STEP_UP_REQUIRED,
        'Confirm your second factor, then send this again',
      );
    return personId;
  }
}
