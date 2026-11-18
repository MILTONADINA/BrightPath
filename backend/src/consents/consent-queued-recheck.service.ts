import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  LawfulException,
  QueuedVerdict,
  queuedProcessingAdmitted,
} from '../privacy-rights/consent-scope.helper';
import type { ConsentSubjectKind } from './consent-age-basis';
import { loadLatestGrant, toScopedGrant } from './consent-scope-check.helper';

/**
 * Feature 83 FR-008 / US-83.5 (BP-BLUEPRINT-0434-CONSENT-001): queued
 * processing re-checks its grant at the declared boundary, immediately before
 * the effect runs. The queue item carries the scope captured at enqueue; the
 * ledger supplies the grant as it is now.
 *
 * - unchanged valid grant: runs on CONSENT;
 * - changed purpose, notice or authority, or withdrawal: only the scope
 *   captured at enqueue is ever evaluated, and the item stops;
 * - an independently authorised lawful exception for the queued purpose is
 *   the only way a stopped item runs, and the verdict names it explicitly.
 *
 * A ledger read failure propagates: the item is not run (fail closed) and the
 * caller's retry policy decides when to re-check.
 */

/** Tenant and school captured when the work was queued (never widened). */
export interface ConsentJobScope {
  readonly tenantId: string;
  readonly organizationId: string;
}

export interface QueuedConsentItem {
  readonly subjectKind: ConsentSubjectKind;
  readonly subjectRef: string;
  readonly purpose: string;
  readonly fields: readonly string[];
  readonly audience: string;
  readonly noticeVersionAtEnqueue: string;
  readonly grantorRefAtEnqueue: string;
  /** Reference to a separately recorded lawful exception, if any. */
  readonly lawfulExceptionRef: string | null;
}

/**
 * Resolves a lawful-exception reference to an independently authorised
 * exception for one purpose. Never inferred from the queue item itself.
 */
export interface ConsentLawfulExceptionVerifier {
  verify(
    scope: ConsentJobScope,
    ref: string,
    purpose: string,
  ): Promise<LawfulException | null>;
}

export const CONSENT_LAWFUL_EXCEPTION_VERIFIER = Symbol(
  'CONSENT_LAWFUL_EXCEPTION_VERIFIER',
);

/**
 * DENY BY DEFAULT: no register of independently authorised lawful exceptions
 * for consent-dependent processing has been specified or approved (LB-08), so
 * no reference verifies and no stopped item runs on an exception.
 */
@Injectable()
export class UnregisteredLawfulExceptionVerifier
  implements ConsentLawfulExceptionVerifier
{
  verify(): Promise<LawfulException | null> {
    return Promise.resolve(null);
  }
}

@Injectable()
export class ConsentQueuedRecheckService {
  private readonly logger = new Logger(ConsentQueuedRecheckService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONSENT_LAWFUL_EXCEPTION_VERIFIER)
    private readonly exceptions: ConsentLawfulExceptionVerifier,
  ) {}

  async recheck(
    scope: ConsentJobScope,
    item: QueuedConsentItem,
    now: Date = new Date(),
  ): Promise<QueuedVerdict> {
    const row = await loadLatestGrant(
      this.prisma,
      { tenant_id: scope.tenantId, organization_id: scope.organizationId },
      { kind: item.subjectKind, ref: item.subjectRef },
      item.purpose,
      item.audience,
    );
    const current = row ? await toScopedGrant(this.prisma, row) : null;
    const exception = item.lawfulExceptionRef
      ? await this.exceptions.verify(
          scope,
          item.lawfulExceptionRef,
          item.purpose,
        )
      : null;
    const verdict = queuedProcessingAdmitted(
      current,
      {
        purpose: item.purpose,
        fields: [...item.fields],
        audience: item.audience,
        noticeVersionAtEnqueue: item.noticeVersionAtEnqueue,
        grantorRefAtEnqueue: item.grantorRefAtEnqueue,
        lawfulException: exception,
      },
      now,
    );
    if (!verdict.run) {
      // Bounded fields only: purpose is a registered token, code is closed.
      this.logger.log(
        `consent_denied purpose=${item.purpose} code=${verdict.code}`,
      );
    }
    return verdict;
  }

  /** Convenience for workers: true only when the item may run now. */
  async admitted(
    scope: ConsentJobScope,
    item: QueuedConsentItem,
    now: Date = new Date(),
  ): Promise<boolean> {
    return (await this.recheck(scope, item, now)).run;
  }
}
