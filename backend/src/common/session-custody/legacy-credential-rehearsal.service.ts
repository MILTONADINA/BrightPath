import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { SESSION_CUSTODY_CAPABILITIES } from '../capabilities/session-custody.capabilities';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import {
  assertReceiptHasNoSecret,
  receiptDigest,
} from './evidence-receipt-filter.helper';
import {
  CLIENT_ROLES,
  RLS_BYPASS_ROLES,
  evaluateRetirementRehearsal,
  type RehearsalStepRecord,
  type RehearsalVerdict,
} from './legacy-credential.helper';
import { assertCustodyOperator } from './session-custody-operator.helper';

export const LEGACY_REHEARSAL_CLAIM = 'LEGACY_CREDENTIAL_REHEARSAL';
const CAP = SESSION_CUSTODY_CAPABILITIES.LEGACY_REHEARSAL_RECORD;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const MAX_STEPS = 20;

export interface LegacyRehearsalReceipt {
  readonly kind: 'LEGACY_CREDENTIAL_REHEARSAL';
  readonly run_id: string;
  readonly steps: readonly {
    readonly order: number;
    readonly step: string;
    readonly completed_at: string;
    readonly artifact_digest: string;
  }[];
  readonly verdict: {
    readonly ok: boolean;
    readonly missing: readonly string[];
    readonly out_of_order: readonly string[];
    readonly unknown: readonly string[];
  };
  readonly threat: {
    readonly client_roles_checked: readonly string[];
    readonly rls_bypass_roles: readonly string[];
  };
}

/**
 * BPA-SESSION-CUSTODY - quarantine/removal rehearsal receipt (FR-007, FR-008,
 * US-34.3; Key Entities "Quarantine/removal rehearsal receipt").
 *
 * Persists the ordered record of a rehearsal performed on a RESTORED COPY
 * (inventory, verified backup, quarantine, restore, re-applied quarantine,
 * contract refresh) as one custody_evidence_receipts row. The stored row holds
 * the receipt digest, the green/red status and the ordered step names only;
 * each step contributes its artifact digest and time to the digested receipt,
 * never a value. The payload passes the refusing secret filter, so canary or
 * secret-shaped text stops the write. Authority is rechecked live before every
 * step and before the write; a replayed run id converges on one row. This
 * service never drops a column: DROP follows a green rehearsal and one
 * zero-reader release (evaluateColumnDropReadiness).
 */
@Injectable()
export class LegacyCredentialRehearsalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly receipts: CustodyEvidenceReceiptService,
  ) {}

  async record(input: {
    operatorId: string;
    steps: readonly RehearsalStepRecord[];
    runId?: string;
    canaries?: readonly string[];
  }) {
    const runId = input.runId ?? randomUUID();
    const canaries = input.canaries ?? [];
    const recheck = (step: string) =>
      assertCustodyOperator(this.prisma, input.operatorId, CAP, step);
    await recheck('rehearsal.start');
    if (input.steps.length === 0 || input.steps.length > MAX_STEPS) {
      throw new DomainException(
        ErrorCode.CUSTODY_INPUT_INVALID,
        `A rehearsal records between 1 and ${MAX_STEPS} steps`,
      );
    }
    const steps: LegacyRehearsalReceipt['steps'][number][] = [];
    for (const [i, s] of input.steps.entries()) {
      await recheck(`rehearsal.step.${i + 1}`);
      steps.push(validStep(s, i));
    }
    const verdict = evaluateRetirementRehearsal(steps, canaries);
    const receipt = buildRehearsalReceipt(runId, steps, verdict);
    assertReceiptHasNoSecret(receipt, canaries);
    const digest = receiptDigest(receipt);
    await recheck('rehearsal.record');
    const row = await this.receipts.record(
      {
        runId,
        claim: LEGACY_REHEARSAL_CLAIM,
        status: verdict.ok ? 'RECORDED' : 'REJECTED',
        evidenceIds: steps.map((s) => `${s.order}:${s.step}`),
        evidenceDigest: digest,
      },
      {
        eventType: 'LEGACY_REHEARSAL',
        actorId: input.operatorId,
        facts: {
          ok: verdict.ok,
          steps_recorded: steps.length,
          missing_steps: [...verdict.missing],
          out_of_order_steps: [...verdict.outOfOrder],
          unknown_step_count: verdict.unknown.length,
        },
      },
    );
    return { receipt, digest, receiptId: row.id, ok: verdict.ok };
  }
}

function validStep(
  s: RehearsalStepRecord,
  i: number,
): LegacyRehearsalReceipt['steps'][number] {
  const completed = new Date(s?.completed_at ?? '');
  if (
    typeof s?.step !== 'string' ||
    !/^[a-z][a-z0-9_]{0,63}$/.test(s.step) ||
    Number.isNaN(completed.getTime()) ||
    typeof s.artifact_digest !== 'string' ||
    !DIGEST.test(s.artifact_digest)
  ) {
    throw new DomainException(
      ErrorCode.CUSTODY_INPUT_INVALID,
      'Each rehearsal step needs a snake_case name, an ISO time and a sha256 artifact digest',
      { step_index: i + 1 },
    );
  }
  return {
    order: i + 1,
    step: s.step,
    completed_at: completed.toISOString(),
    artifact_digest: s.artifact_digest,
  };
}

export function buildRehearsalReceipt(
  runId: string,
  steps: LegacyRehearsalReceipt['steps'],
  verdict: RehearsalVerdict,
): LegacyRehearsalReceipt {
  return {
    kind: 'LEGACY_CREDENTIAL_REHEARSAL',
    run_id: runId,
    steps,
    verdict: {
      ok: verdict.ok,
      missing: [...verdict.missing],
      out_of_order: [...verdict.outOfOrder],
      unknown: [...verdict.unknown],
    },
    threat: {
      client_roles_checked: [...CLIENT_ROLES],
      rls_bypass_roles: [...RLS_BYPASS_ROLES],
    },
  };
}
