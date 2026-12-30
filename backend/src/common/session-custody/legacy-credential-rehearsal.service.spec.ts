import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import { ReceiptSecretRefusedError } from './evidence-receipt-filter.helper';
import { REHEARSAL_STEPS } from './legacy-credential.helper';
import {
  LEGACY_REHEARSAL_CLAIM,
  LegacyCredentialRehearsalService,
} from './legacy-credential-rehearsal.service';
import {
  custodyFakeDb,
  persisted,
} from './session-custody-fake-db.spec-helper';

const OPERATOR = '99999999-2222-4333-8444-555555555555';
const RUN = '11111111-2222-4333-8444-555555555555';
const digest = (c: string) => `sha256:${c.repeat(64)}`;

const greenSteps = REHEARSAL_STEPS.map((step, i) => ({
  step,
  completed_at: `2026-11-1${i}T08:00:00.000Z`,
  artifact_digest: digest(String(i)),
}));

function build(rolesPerCall?: string[][]) {
  const db = custodyFakeDb(rolesPerCall);
  const receipts = new CustodyEvidenceReceiptService(db as never);
  return {
    db,
    svc: new LegacyCredentialRehearsalService(db as never, receipts),
  };
}

describe('BPA-SESSION-CUSTODY US-34.3 / FR-008 legacy-credential rehearsal receipt', () => {
  it('US-34.3 records an ordered green rehearsal as one receipt and one audit event, digests and counts only', async () => {
    const { db, svc } = build();
    const out = await svc.record({
      operatorId: OPERATOR,
      runId: RUN,
      steps: greenSteps,
    });
    expect(out.ok).toBe(true);
    expect(db.receipts).toHaveLength(1);
    const [row] = db.receipts;
    expect(row).toMatchObject({
      run_id: RUN,
      claim: LEGACY_REHEARSAL_CLAIM,
      status: 'RECORDED',
      evidence_digest: out.digest,
      evidence_ids: REHEARSAL_STEPS.map((s, i) => `${i + 1}:${s}`),
    });
    expect(out.receipt.steps.map((s) => s.step)).toEqual([...REHEARSAL_STEPS]);
    expect(out.receipt.threat.client_roles_checked).toEqual([
      'anon',
      'authenticated',
      'PUBLIC',
    ]);
    expect(out.receipt.threat.rls_bypass_roles).toEqual([
      'service_role',
      'postgres',
    ]);
    // Audit in the receipt's transaction: actor, digest, counts; never a value.
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.audits).toEqual([
      expect.objectContaining({
        event_type: 'LEGACY_REHEARSAL',
        actor_id: OPERATOR,
        receipt_id: row.id,
        receipt_digest: out.digest,
        facts: expect.objectContaining({
          ok: true,
          steps_recorded: REHEARSAL_STEPS.length,
        }),
      }),
    ]);
  });

  it('US-34.3 a missing or out-of-order step is recorded REJECTED, never green', async () => {
    const { db, svc } = build();
    const steps = [greenSteps[0], greenSteps[3], greenSteps[2]];
    const out = await svc.record({ operatorId: OPERATOR, runId: RUN, steps });
    expect(out.ok).toBe(false);
    expect(db.receipts[0].status).toBe('REJECTED');
    expect(out.receipt.verdict.missing).toEqual(
      expect.arrayContaining([
        'backup_verified',
        'quarantine_reapplied',
        'contracts_regenerated',
      ]),
    );
    expect(out.receipt.verdict.out_of_order).toEqual(['quarantine_applied']);
  });

  it('US-34.3 a replayed run id converges on one row and one audit event', async () => {
    const { db, svc } = build();
    const first = await svc.record({
      operatorId: OPERATOR,
      runId: RUN,
      steps: greenSteps,
    });
    const replay = await svc.record({
      operatorId: OPERATOR,
      runId: RUN,
      steps: greenSteps,
    });
    expect(replay.receiptId).toBe(first.receiptId);
    expect(db.receipts).toHaveLength(1);
    expect(db.audits).toHaveLength(1);
  });

  it('US-34.3 a planted canary is refused and never appears in any receipt or audit row', async () => {
    const CANARY = 'canary_rehearsal_secret_34';
    const { db, svc } = build();
    const planted = [
      ...greenSteps.slice(0, 2),
      { ...greenSteps[2], step: CANARY },
    ];
    await expect(
      svc.record({
        operatorId: OPERATOR,
        runId: RUN,
        steps: planted,
        canaries: [CANARY],
      }),
    ).rejects.toBeInstanceOf(ReceiptSecretRefusedError);
    expect(db.receipts).toHaveLength(0);
    // A clean run under the same canary list stores nothing canary-shaped.
    await svc.record({
      operatorId: OPERATOR,
      runId: RUN,
      steps: greenSteps,
      canaries: [CANARY],
    });
    expect(persisted(db)).not.toContain(CANARY);
  });

  it('US-34.3 a secret-shaped artifact digest is refused before any write', async () => {
    const { db, svc } = build();
    const steps = [
      { ...greenSteps[0], artifact_digest: '$2b$10$abcdefghijklmnopqrstuv' },
    ];
    await expect(
      svc.record({ operatorId: OPERATOR, runId: RUN, steps }),
    ).rejects.toMatchObject({
      code: ErrorCode.CUSTODY_INPUT_INVALID,
    });
    expect(db.receipts).toHaveLength(0);
    expect(persisted(db)).not.toContain('$2b$');
  });

  it('US-34.3 an operator revoked mid-run stops at the next step boundary and writes nothing more', async () => {
    const { db, svc } = build([['platform_admin'], ['platform_admin'], []]);
    const err = await svc
      .record({ operatorId: OPERATOR, runId: RUN, steps: greenSteps })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.CUSTODY_OPERATOR_UNAUTHORIZED,
    );
    expect((err as DomainException).details).toEqual({
      step: 'rehearsal.step.2',
      capability: 'session_custody.legacy_rehearsal.record',
    });
    expect(db.receipts).toHaveLength(0);
    expect(db.audits).toHaveLength(0);
  });

  it('US-34.3 a school-scoped or tenant role never qualifies as the operator', async () => {
    const { db, svc } = build([['admin', 'owner']]);
    await expect(
      svc.record({ operatorId: OPERATOR, runId: RUN, steps: greenSteps }),
    ).rejects.toMatchObject({
      code: ErrorCode.CUSTODY_OPERATOR_UNAUTHORIZED,
    });
    expect(db.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: OPERATOR, tenant_id: null, organization_id: null },
      }),
    );
  });

  it('US-34.3 the rehearsal never drops a column (DROP only after a green rehearsal and a zero-reader release)', () => {
    const src = readFileSync(
      join(__dirname, 'legacy-credential-rehearsal.service.ts'),
      'utf8',
    );
    expect(src).not.toMatch(/DROP\s+COLUMN|\$executeRaw/i);
  });
});
