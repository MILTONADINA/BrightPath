import { CustodyEvidenceReceiptService } from './custody-evidence-receipt.service';
import { LegacyCredentialInventoryService } from './legacy-credential-inventory.service';
import { LegacyCredentialRehearsalService } from './legacy-credential-rehearsal.service';
import { REHEARSAL_STEPS } from './legacy-credential.helper';
import {
  SessionCustodyRunbookModule,
  parseRunbookArgs,
  runRunbookCli,
} from './legacy-credential-runbook.cli';
import { SessionCustodyEvidenceRecorderService } from './session-custody-evidence-recorder.service';
import { SessionCustodyModule } from './session-custody.module';
import {
  custodyFakeDb,
  persisted,
  type CustodyFakeDb,
} from './session-custody-fake-db.spec-helper';

const OPERATOR = '99999999-2222-4333-8444-555555555555';
const RUN = '11111111-2222-4333-8444-555555555555';

function harness(
  db: CustodyFakeDb = custodyFakeDb(),
  files: Record<string, string> = {},
) {
  const receipts = new CustodyEvidenceReceiptService(db as never);
  const readiness = { getCustodyBlock: jest.fn() };
  const services = new Map<unknown, unknown>([
    [
      LegacyCredentialInventoryService,
      new LegacyCredentialInventoryService(db as never, receipts),
    ],
    [
      LegacyCredentialRehearsalService,
      new LegacyCredentialRehearsalService(db as never, receipts),
    ],
    [
      SessionCustodyEvidenceRecorderService,
      new SessionCustodyEvidenceRecorderService(
        db as never,
        receipts,
        readiness as never,
      ),
    ],
  ]);
  const context = {
    get: jest.fn((cls: unknown) => services.get(cls)),
    close: jest.fn(),
  };
  const out: string[] = [];
  const err: string[] = [];
  const deps = {
    createContext: jest.fn().mockResolvedValue(context),
    out: (l: string) => out.push(l),
    err: (l: string) => err.push(l),
    readFile: (p: string) => {
      if (!(p in files)) throw new Error('ENOENT');
      return files[p];
    },
  };
  return { db, deps, out, err, context, readiness };
}

describe('BPA-SESSION-CUSTODY FR-007 / US-34.3 operator runbook CLI', () => {
  it('FR-007 rejects a missing operator or unknown command as usage, before any context is created', async () => {
    const h = harness();
    expect(await runRunbookCli(['inventory'], h.deps)).toBe(2);
    expect(
      await runRunbookCli(['drop-columns', '--operator', OPERATOR], h.deps),
    ).toBe(2);
    expect(
      await runRunbookCli(['rehearsal', '--operator', OPERATOR], h.deps),
    ).toBe(2);
    expect(h.deps.createContext).not.toHaveBeenCalled();
    expect(
      parseRunbookArgs(['inventory', '--operator', OPERATOR, '--run-id', RUN]),
    ).toMatchObject({
      command: 'inventory',
      operatorId: OPERATOR,
      runId: RUN,
    });
  });

  it('FR-007 runs the inventory and records one receipt with its audit event; a replayed run id converges', async () => {
    const h = harness();
    const argv = ['inventory', '--operator', OPERATOR, '--run-id', RUN];
    expect(await runRunbookCli(argv, h.deps)).toBe(0);
    expect(await runRunbookCli(argv, h.deps)).toBe(0);
    expect(h.db.receipts).toHaveLength(1);
    expect(h.db.audits).toHaveLength(1);
    expect(h.db.audits[0]).toMatchObject({
      event_type: 'LEGACY_INVENTORY_RUN',
      actor_id: OPERATOR,
    });
    const [first, second] = h.out.map((l) => JSON.parse(l));
    expect(second.receiptId).toBe(first.receiptId);
    expect(first.receipt.threat.rls_bypass_roles).toEqual([
      'service_role',
      'postgres',
    ]);
    expect(
      first.receipt.columns.map(
        (c: { non_null_count: number }) => c.non_null_count,
      ),
    ).toEqual([3, 3]);
    expect(h.context.close).toHaveBeenCalledTimes(2);
  });

  it('FR-007 a canary reaching the inventory is refused; it never appears in a receipt or in the output', async () => {
    const CANARY = 'canary-role-34-secret';
    const db = custodyFakeDb();
    db.$queryRaw.mockImplementation(async (strings: TemplateStringsArray) => {
      const sql = strings.join('?');
      if (sql.includes('information_schema.columns'))
        return [{ column_name: 'password_hash' }];
      if (sql.includes('column_privileges')) {
        return [
          {
            column_name: 'password_hash',
            grantee: CANARY,
            privilege_type: 'SELECT',
          },
        ];
      }
      if (sql.includes('pg_class')) return [{ enabled: true }];
      return [{ n: BigInt(1) }];
    });
    const h = harness(db);
    const code = await runRunbookCli(
      [
        'inventory',
        '--operator',
        OPERATOR,
        '--run-id',
        RUN,
        '--canary',
        CANARY,
      ],
      h.deps,
    );
    expect(code).toBe(1);
    expect(h.err.join('\n')).toContain('CUSTODY.RECEIPT.REFUSED');
    expect(h.err.join('\n')).not.toContain(CANARY);
    expect(h.out.join('\n')).not.toContain(CANARY);
    expect(db.receipts).toHaveLength(0);
    expect(persisted(db)).not.toContain(CANARY);
  });

  it('FR-007 a non-operator is refused with the typed code and nothing is written', async () => {
    const h = harness(custodyFakeDb([['teacher']]));
    expect(
      await runRunbookCli(['inventory', '--operator', OPERATOR], h.deps),
    ).toBe(1);
    expect(h.err[0]).toContain('CUSTODY.OPERATOR.UNAUTHORIZED');
    expect(h.err[0]).not.toContain(OPERATOR);
    expect(h.db.receipts).toHaveLength(0);
  });

  it('US-34.3 records the rehearsal from a steps file; a red rehearsal exits 1 after recording it', async () => {
    const steps = REHEARSAL_STEPS.map((step, i) => ({
      step,
      completed_at: `2026-11-1${i}T08:00:00Z`,
      artifact_digest: `sha256:${String(i).repeat(64)}`,
    }));
    const h = harness(custodyFakeDb(), {
      'green.json': JSON.stringify({ steps }),
      'red.json': JSON.stringify(steps.slice(0, 2)),
    });
    expect(
      await runRunbookCli(
        ['rehearsal', '--operator', OPERATOR, '--steps', 'green.json'],
        h.deps,
      ),
    ).toBe(0);
    expect(
      await runRunbookCli(
        ['rehearsal', '--operator', OPERATOR, '--steps', 'red.json'],
        h.deps,
      ),
    ).toBe(1);
    expect(h.db.receipts.map((r) => r.status)).toEqual([
      'RECORDED',
      'REJECTED',
    ]);
    expect(h.db.audits.map((a) => a.event_type)).toEqual([
      'LEGACY_REHEARSAL',
      'LEGACY_REHEARSAL',
    ]);
  });

  it('US-34.1 an accepted custody verdict from a report is refused (deny by default), a proposal is recorded', async () => {
    const h = harness(custodyFakeDb(), {
      'accepted.json': JSON.stringify({
        verdicts: [{ kind: 'accepted', source: 'x', evidenceIds: ['ADR-012'] }],
      }),
      'proposal.json': JSON.stringify({
        verdicts: [{ kind: 'proposal', source: 'docs/x.json' }],
      }),
    });
    expect(
      await runRunbookCli(
        ['custody-verdict', '--operator', OPERATOR, '--input', 'accepted.json'],
        h.deps,
      ),
    ).toBe(1);
    expect(h.err[0]).toContain('CUSTODY.ACCEPTANCE.UNPROVEN');
    expect(
      await runRunbookCli(
        ['custody-verdict', '--operator', OPERATOR, '--input', 'proposal.json'],
        h.deps,
      ),
    ).toBe(0);
    expect(h.db.receipts.map((r) => [r.claim, r.status])).toEqual([
      ['NATIVE_SESSION_CUSTODY', 'PROPOSAL'],
    ]);
    expect(h.db.audits[0]).toMatchObject({
      event_type: 'CUSTODY_VERDICT_COMPUTED',
      actor_id: OPERATOR,
    });
  });

  it('US-34.2 a parameter comparison with an unavailable evidence store fails closed and writes nothing', async () => {
    const h = harness();
    h.readiness.getCustodyBlock.mockResolvedValue({
      evaluated: false,
      activationAllowed: false,
    });
    expect(
      await runRunbookCli(
        ['parameter-comparison', '--operator', OPERATOR],
        h.deps,
      ),
    ).toBe(1);
    expect(h.err[0]).toContain('CUSTODY.EVIDENCE.UNAVAILABLE');
    expect(h.db.receipts).toHaveLength(0);
  });

  it('FR-007 the runbook exposes no HTTP route: neither module declares a controller', () => {
    for (const mod of [SessionCustodyRunbookModule, SessionCustodyModule]) {
      expect(Reflect.getMetadata('controllers', mod) ?? []).toEqual([]);
    }
  });
});
