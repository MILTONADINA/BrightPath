import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  authorizeCustodyAction,
  type CachedDataAction,
  CUSTODY_EXCEPTION_GRANTS,
  CUSTODY_POLICY_SOURCE,
  type CustodyDecision,
  type CustodyExceptionGrantPort,
  type CustodyPolicyRow,
  type CustodyPolicySourcePort,
  type CustodySubject,
  decideRevocationCustody,
  type UnsyncedIntentAction,
} from './revocation-custody.policy';

/**
 * Feature 36 FR-005 (BP-REVOCATION-001), backend side of revocation custody.
 *
 * Every authority sink revokes through authority-generation-bump.helper.ts,
 * whose AUTHORITY_GENERATION_BUMP audit row (same transaction as the
 * revocation) records the default custody decision for every data class
 * (`revocationCustodyAuditFact`): lock cached data, quarantine unsynced
 * intent, never purge. This service is the runtime consumer of the policy
 * ports: it produces the class-specific decision (an approved in-force policy
 * row may change it) and is the only gate for the exceptional export/purge
 * paths, which a revoked principal can never use (deny-all grants by default).
 *
 * Device enforcement is feature 39's scope. OPEN QUESTION (FR-005): neither
 * the feature 36 spec nor BLUEPRINT.md names an endpoint through which the
 * revoked principal's own device reads this decision, so none is exposed; the
 * decision stays server-side, consumed by the revocation path.
 */

export interface CustodyActionRequest {
  action: CachedDataAction | UnsyncedIntentAction;
  target: 'cached_data' | 'unsynced_intent';
}

export interface CustodyActor {
  userId: string;
  tenantId: string | null | undefined;
}

@Injectable()
export class RevocationCustodyService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CUSTODY_POLICY_SOURCE)
    private readonly policies: CustodyPolicySourcePort,
    @Inject(CUSTODY_EXCEPTION_GRANTS)
    private readonly grants: CustodyExceptionGrantPort,
  ) {}

  /**
   * The custody decision for one data class of a revoked principal. A policy
   * source failure is never read as permission: it falls back to the default
   * (lock + quarantine, no purge).
   */
  async decide(
    subject: CustodySubject,
    now = new Date(),
  ): Promise<CustodyDecision> {
    let policy: CustodyPolicyRow | null = null;
    try {
      policy = await this.policies.policyFor(
        subject.tenantId,
        subject.dataClass,
      );
    } catch {
      policy = null;
    }
    return decideRevocationCustody(subject, policy, now);
  }

  /**
   * Gate for carrying out a custody action. The subject must really be a
   * revoked principal of this tenant (a committed principal generation row
   * exists: every revocation sink writes one); export/purge additionally
   * need the in-force decision, a different separately granted actor and
   * never the revoked principal itself.
   */
  async authorizeAction(
    subject: CustodySubject,
    requested: CustodyActionRequest,
    actor: CustodyActor | null,
  ): Promise<CustodyDecision> {
    await this.assertRevokedPrincipal(subject);
    const decision = await this.decide(subject);
    await authorizeCustodyAction(
      this.grants,
      subject,
      decision,
      requested,
      actor,
    );
    return decision;
  }

  private async assertRevokedPrincipal(subject: CustodySubject): Promise<void> {
    const row = await this.prisma.authority_generations.findFirst({
      where: {
        tenant_id: subject.tenantId,
        subject_kind: 'principal',
        subject_id: subject.revokedPrincipalId,
      },
      select: { generation: true },
    });
    if (!row || BigInt(row.generation) <= 0n) {
      throw new DomainException(
        ErrorCode.REVOCATION_CUSTODY_PATH_DENIED,
        'This custody action is not available',
      );
    }
  }
}
