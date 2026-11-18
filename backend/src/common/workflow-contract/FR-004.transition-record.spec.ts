// Row FR-004 / FR-005 (feature 94, BP-BLUEPRINT-0465-001): the durable
// TransitionRecord. Guards asserted: tenant_id and organization_id are always the
// server-derived scope; transition id, aggregate type and contract version come
// from the bound contract entry; a replay of the same (tenant, intent, transition)
// returns the existing record with no second insert; the same intent against
// another aggregate is a conflict, never a replay; the table is append-only and
// RLS-enabled with no client write grant; audit lines are ids-only.
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../errors/error-codes';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_TRANSITION_IDS,
} from './workflow-contract.registry';
import {
  recordWorkflowTransition,
  type TransitionRecordTx,
} from './workflow-transition-record.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const AGGREGATE = '55555555-5555-4555-8555-555555555555';
const OTHER_AGGREGATE = '58585858-5858-4585-8585-585858585858';
const INTENT = '66666666-6666-4666-8666-666666666666';
const ACTOR = '44444444-4444-4444-8444-444444444444';

const entry = PUBLISHED_WORKFLOW_CONTRACT.transitions.find(
  (t) => t.transition_id === WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
)!;

const input = (overrides: Record<string, unknown> = {}) => ({
  tenantId: TENANT,
  organizationId: ORG,
  entry,
  aggregateId: AGGREGATE,
  baseVersion: 3,
  resultVersion: 4,
  intentId: INTENT,
  actorId: ACTOR,
  reason: 'a private reason that must never be logged',
  ...overrides,
});

const storedRecord = (overrides: Record<string, unknown> = {}) => ({
  id: 'record-1',
  organization_id: ORG,
  aggregate_type: entry.aggregate_id,
  aggregate_id: AGGREGATE,
  transition_id: entry.transition_id,
  contract_version: PUBLISHED_WORKFLOW_CONTRACT.contract_version,
  base_version: BigInt(3),
  result_version: BigInt(4),
  intent_id: INTENT,
  created_at: new Date('2026-11-12T08:00:00Z'),
  ...overrides,
});

describe('FR-004 durable TransitionRecord', () => {
  const tx = {
    transition_records: { findFirst: jest.fn(), create: jest.fn() },
  };
  let logs: string[];

  beforeEach(() => {
    jest.clearAllMocks();
    logs = [];
    const capture = (message: unknown) => {
      logs.push(String(message));
    };
    jest.spyOn(Logger.prototype, 'log').mockImplementation(capture);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(capture);
  });

  afterEach(() => jest.restoreAllMocks());

  it('inserts one record with server-derived tenant, school and contract-derived ids', async () => {
    tx.transition_records.findFirst.mockResolvedValueOnce(null);
    tx.transition_records.create.mockResolvedValueOnce(storedRecord());

    const record = await recordWorkflowTransition(
      tx as unknown as TransitionRecordTx,
      input(),
    );

    expect(record.id).toBe('record-1');
    expect(tx.transition_records.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: ORG,
          intent_id: INTENT,
          transition_id: entry.transition_id,
        },
      }),
    );
    expect(tx.transition_records.create).toHaveBeenCalledTimes(1);
    const data = tx.transition_records.create.mock.calls[0][0].data;
    expect(data).toEqual(
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        aggregate_type: 'attendance_policy_version',
        aggregate_id: AGGREGATE,
        transition_id: 'attendance_policy.publish',
        contract_version: PUBLISHED_WORKFLOW_CONTRACT.contract_version,
        base_version: BigInt(3),
        result_version: BigInt(4),
        intent_id: INTENT,
        actor_principal_id: ACTOR,
      }),
    );
  });

  it('returns the existing record on a same-intent replay and inserts nothing', async () => {
    tx.transition_records.findFirst.mockResolvedValueOnce(storedRecord());

    const record = await recordWorkflowTransition(
      tx as unknown as TransitionRecordTx,
      input(),
    );

    expect(record.id).toBe('record-1');
    expect(tx.transition_records.create).not.toHaveBeenCalled();
  });

  it('treats the same intent against another aggregate as a conflict, not a replay', async () => {
    tx.transition_records.findFirst.mockResolvedValueOnce(
      storedRecord({ aggregate_id: OTHER_AGGREGATE }),
    );

    await expect(
      recordWorkflowTransition(tx as unknown as TransitionRecordTx, input()),
    ).rejects.toMatchObject({ code: ErrorCode.WORKFLOW_VERSION_STALE });
    expect(tx.transition_records.create).not.toHaveBeenCalled();
    expect(logs.some((l) => l.startsWith('workflow.transition.conflicted'))).toBe(
      true,
    );
  });

  it('maps a unique-key race (result version or intent taken) to a typed conflict', async () => {
    tx.transition_records.findFirst.mockResolvedValueOnce(null);
    tx.transition_records.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );

    await expect(
      recordWorkflowTransition(tx as unknown as TransitionRecordTx, input()),
    ).rejects.toMatchObject({ code: ErrorCode.WORKFLOW_VERSION_STALE });
  });

  it.each([
    ['an empty tenant', { tenantId: '' }],
    ['an empty school', { organizationId: '' }],
    ['a non-advancing version', { resultVersion: 3 }],
    ['an unbounded reason', { reason: 'x'.repeat(501) }],
  ])('fails closed on %s without writing', async (_label, overrides) => {
    await expect(
      recordWorkflowTransition(
        tx as unknown as TransitionRecordTx,
        input(overrides),
      ),
    ).rejects.toThrow('workflow.transition_record_invalid');
    expect(tx.transition_records.findFirst).not.toHaveBeenCalled();
    expect(tx.transition_records.create).not.toHaveBeenCalled();
  });

  it('logs ids only: no reason, tenant, school or principal identifier', async () => {
    tx.transition_records.findFirst.mockResolvedValueOnce(null);
    tx.transition_records.create.mockResolvedValueOnce(storedRecord());

    await recordWorkflowTransition(tx as unknown as TransitionRecordTx, input());

    const joined = logs.join('\n');
    expect(joined).toContain('workflow.transition.committed');
    for (const secret of [TENANT, ORG, ACTOR, INTENT, 'private reason']) {
      expect(joined).not.toContain(secret);
    }
  });

  describe('migration', () => {
    // Read inside the tests, not at collection time: an unreadable migration
    // tree must fail these assertions, never abort the whole suite (which
    // would silently drop the record-helper tests above from the run).
    const dir = join(__dirname, '../../../../supabase/migrations');
    let file: string | undefined;
    let sql = '';
    beforeAll(() => {
      file = readdirSync(dir).find((f) =>
        /^\d{14}_transition_records\.sql$/.test(f),
      );
      sql = file ? readFileSync(join(dir, file), 'utf8') : '';
    });

    it('exists under the timestamped name', () => {
      expect(file).toBeDefined();
    });

    it('declares both replay/ordering unique keys and the same-scope org FK', () => {
      expect(sql).toMatch(
        /UNIQUE \(tenant_id, aggregate_type, aggregate_id, result_version\)/,
      );
      expect(sql).toMatch(/UNIQUE \(tenant_id, intent_id, transition_id\)/);
      expect(sql).toMatch(
        /FOREIGN KEY \(tenant_id, organization_id\)\s+REFERENCES public\.organizations \(tenant_id, id\)/,
      );
      expect(sql).toMatch(/tenant_id\s+uuid NOT NULL/);
      expect(sql).toMatch(/organization_id\s+uuid NOT NULL/);
    });

    it('is append-only, RLS-enabled with static statements and grants no client write', () => {
      expect(sql).toMatch(
        /BEFORE UPDATE OR DELETE ON public\.transition_records/,
      );
      expect(sql).toMatch(
        /ALTER TABLE public\.transition_records ENABLE ROW LEVEL SECURITY;/,
      );
      expect(sql).toMatch(
        /REVOKE ALL ON TABLE public\.transition_records FROM anon, authenticated;/,
      );
      expect(sql).not.toMatch(/GRANT (INSERT|UPDATE|DELETE|ALL)/);
      expect(sql).not.toMatch(/\bEXECUTE format\b|\bDO \$\$/);
      expect(sql).toMatch(/AS RESTRICTIVE FOR SELECT TO authenticated/);
      expect(sql).toMatch(/is_active_org_member\(organization_id\)/);
    });
  });
});
