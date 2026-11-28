import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { SESSION_CUSTODY_CAPABILITIES as CAPS } from '../capabilities/session-custody.capabilities';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import {
  assertReceiptHasNoSecret,
  receiptDigest,
} from './evidence-receipt-filter.helper';
import { assertCustodyOperator } from './session-custody-operator.helper';
import { recordCustodyVerdict } from './session-custody-metrics.helper';
import {
  PARAMETER_COMPARISON_CLAIM,
  SessionCustodyReadinessService,
} from './session-custody-readiness.service';
import { isReadonlyArray } from '../readonly-array.helper';

export const CUSTODY_VERDICT_CLAIM = 'NATIVE_SESSION_CUSTODY';
const VERDICT_KINDS = ['no_claim', 'proposal', 'accepted', 'rejected'] as const;
const EVIDENCE_ID = /^[A-Z][A-Z0-9-]{1,40}$/;
const MAX_VERDICTS = 100;

/** One verdict as printed by `verify-session-custody-claims.mjs --json`. */
export interface ReportedCustodyVerdict {
  readonly kind: string;
  readonly source?: string;
  readonly evidenceIds?: readonly string[];
  readonly missing?: readonly string[];
}

/**
 * BPA-SESSION-CUSTODY - operator-run receipts for the custody verdict and the
 * security-parameter comparison (spec Security "Audit events": custody verdict
 * computed; parameter comparison). Each writes one receipt plus its audit
 * event in one transaction, after a live operator-authority recheck.
 *
 * Deny by default: the backend cannot re-prove INV-SEC-022 acceptance evidence
 * (clause, accepted threat model, accepted ADR) from a report file, so a report
 * containing an `accepted` verdict is refused rather than recorded as
 * ACCEPTED. Only rejected / proposal / no-claim outcomes are recorded.
 */
@Injectable()
export class SessionCustodyEvidenceRecorderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly receipts: CustodyEvidenceReceiptService,
    private readonly readiness: SessionCustodyReadinessService,
  ) {}

  async recordCustodyVerdicts(input: {
    operatorId: string;
    verdicts: readonly ReportedCustodyVerdict[];
    runId?: string;
  }) {
    const runId = input.runId ?? randomUUID();
    await assertCustodyOperator(
      this.prisma,
      input.operatorId,
      CAPS.CUSTODY_VERDICT_RECORD,
      'verdict.start',
    );
    if (
      !isReadonlyArray(input.verdicts) ||
      input.verdicts.length > MAX_VERDICTS
    ) {
      throw new DomainException(
        ErrorCode.CUSTODY_INPUT_INVALID,
        'Verdict report is not a bounded list',
      );
    }
    const kinds = input.verdicts.map((v) => v?.kind);
    if (
      kinds.some(
        (k) => !(VERDICT_KINDS as readonly string[]).includes(String(k)),
      )
    ) {
      throw new DomainException(
        ErrorCode.CUSTODY_INPUT_INVALID,
        'Verdict kind outside the closed set',
      );
    }
    if (kinds.includes('accepted')) {
      throw new DomainException(
        ErrorCode.CUSTODY_ACCEPTANCE_UNPROVEN,
        'An accepted custody verdict cannot be recorded from a report; INV-SEC-022 evidence must be proven first',
      );
    }
    const evidenceIds = [
      ...new Set(
        input.verdicts.flatMap((v) =>
          [...(v.evidenceIds ?? [])].filter((id: string) =>
            EVIDENCE_ID.test(id),
          ),
        ),
      ),
    ].sort();
    const receipt = {
      kind: CUSTODY_VERDICT_CLAIM,
      run_id: runId,
      verdicts: input.verdicts.map((v) => ({
        kind: v.kind,
        source: typeof v.source === 'string' ? v.source : '',
        missing: [...(v.missing ?? [])].map(String),
      })),
    };
    assertReceiptHasNoSecret(receipt);
    const digest = receiptDigest(receipt);
    const status = kinds.includes('rejected')
      ? 'REJECTED'
      : kinds.includes('proposal')
        ? 'PROPOSAL'
        : 'NO_CLAIM';
    await assertCustodyOperator(
      this.prisma,
      input.operatorId,
      CAPS.CUSTODY_VERDICT_RECORD,
      'verdict.record',
    );
    const row = await this.receipts.record(
      {
        runId,
        claim: CUSTODY_VERDICT_CLAIM,
        status,
        evidenceIds,
        evidenceDigest: digest,
      },
      {
        eventType: 'CUSTODY_VERDICT_COMPUTED',
        actorId: input.operatorId,
        facts: {
          verdict: status,
          claims: kinds.length,
          evidence_ids: evidenceIds,
        },
      },
    );
    for (const k of kinds) recordCustodyVerdict(String(k));
    return { receipt, digest, status, receiptId: row.id };
  }

  async recordParameterComparison(input: {
    operatorId: string;
    runId?: string;
    env?: Record<string, string | undefined>;
  }) {
    const runId = input.runId ?? randomUUID();
    await assertCustodyOperator(
      this.prisma,
      input.operatorId,
      CAPS.PARAMETER_COMPARISON_RECORD,
      'comparison.start',
    );
    const block = await this.readiness.getCustodyBlock(
      input.env ?? process.env,
    );
    if (!block.evaluated) {
      // Fails closed: an unavailable evidence store or binding is never recorded as a comparison.
      throw new DomainException(
        ErrorCode.CUSTODY_EVIDENCE_UNAVAILABLE,
        'Custody evidence not evaluated; no comparison receipt was written',
      );
    }
    const receipt = { kind: PARAMETER_COMPARISON_CLAIM, run_id: runId, block };
    const digest = receiptDigest(receipt);
    await assertCustodyOperator(
      this.prisma,
      input.operatorId,
      CAPS.PARAMETER_COMPARISON_RECORD,
      'comparison.record',
    );
    const row = await this.receipts.record(
      {
        runId,
        claim: PARAMETER_COMPARISON_CLAIM,
        status: 'RECORDED',
        evidenceIds: [],
        evidenceDigest: digest,
      },
      {
        eventType: 'PARAMETER_COMPARISON',
        actorId: input.operatorId,
        facts: {
          profile_version: block.profileVersion,
          unbound_constants: block.unboundConstants,
          out_of_set: block.outOfSet,
          unconfigured: block.unconfigured,
          unsupported_features: block.unsupportedFeatures,
          activation_allowed: block.activationAllowed,
        },
      },
    );
    return { block, digest, receiptId: row.id };
  }
}
