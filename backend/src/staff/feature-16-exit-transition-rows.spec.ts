/**
 * Feature 16 whole-row proofs for the exit transition rows:
 * FR-013 (BP-EMPLOYMENT-RESIGN-001), FR-015 (BP-EMPLOYMENT-RETIRE-001) and
 * FR-017 (BP-EMPLOYMENT-TERMINATION-001).
 *
 * Runs the production EmploymentTransitionService and
 * EmploymentExitCustodyService over one stateful store. Any model the exit
 * path has no business touching (payroll, salary, roles, sessions, decisions)
 * throws, so an implicit payroll or access effect fails the test.
 *
 * Scope note: the route admits the ADMIN role label (FR-020 says labels never
 * confer case access); these rows are about the transition itself and are
 * proven on the service.
 */
import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EmploymentTransitionService } from './employment-transition.service';
import { EmploymentExitCustodyService } from './employment-exit-custody.service';
import { EmploymentExitFenceTrigger } from './employment-exit-fence.helper';
import { CreateEmploymentTransitionDto } from './dto/employment-transition.dto';
import { CreateExitCustodyItemDto } from './dto/employment-exit-custody.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

type Row = Record<string, unknown>;

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const E1 = '00000000-0000-4000-8000-0000000000e1';
const HR = '00000000-0000-4000-8000-0000000000c1';
const VERIFIER = '00000000-0000-4000-8000-0000000000c2';
const SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

let n = 0;
const intent = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

function plain(where: Row): Row {
  return Object.fromEntries(
    Object.entries(where).filter(
      ([, v]) => v === null || typeof v !== 'object' || v instanceof Date,
    ),
  );
}

function matches(row: Row, where: Row): boolean {
  return Object.entries(plain(where)).every(([k, v]) => row[k] === v);
}

function store() {
  const t: Record<string, Row[]> = {
    staff: [
      {
        id: E1,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        deleted_at: null,
        contract_end_date: null,
        // Old enough for any statutory age; the exit path must never read it.
        date_of_birth: new Date('1950-01-01T00:00:00.000Z'),
      },
    ],
    employment_policy_versions: [],
    employment_transitions: [],
    employment_exit_work_items: [],
    audit_logs: [],
    hr_employments: [],
    hr_employment_versions: [],
  };
  const writes: string[] = [];
  const staffUpdates: Row[] = [];
  let seq = 0;
  const db: Record<string, unknown> = {
    staff: {
      findFirst: async ({ where, select }: { where: Row; select?: Row }) => {
        const r = t.staff.find((s) => matches(s, where));
        if (!r) return null;
        return select
          ? Object.fromEntries(Object.keys(select).map((k) => [k, r[k]]))
          : r;
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        writes.push('staff.updateMany');
        staffUpdates.push(data);
        const hits = t.staff.filter((s) => matches(s, where));
        hits.forEach((s) => Object.assign(s, data));
        return { count: hits.length };
      },
    },
    employment_policy_versions: {
      findFirst: async ({ where }: { where: Row }) => {
        const on = (where.effective_from as { lte: Date }).lte;
        const hits = t.employment_policy_versions
          .filter((p) => matches(p, where))
          .filter((p) => (p.effective_from as Date) <= on)
          .sort((a, b) => (b.version_no as number) - (a.version_no as number));
        return hits[0] ? { id: hits[0].id, rules: hits[0].rules } : null;
      },
    },
  };
  for (const name of [
    'employment_transitions',
    'employment_exit_work_items',
    'audit_logs',
    'hr_employments',
    'hr_employment_versions',
  ]) {
    db[name] = {
      findFirst: async ({ where }: { where: Row }) =>
        t[name].find((r) => matches(r, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        writes.push(`${name}.create`);
        const row = { id: `${name}-${++seq}`, status: 'open', ...data };
        t[name].push(row);
        return row;
      },
    };
  }
  const proxy: unknown = new Proxy(db, {
    get(target, prop) {
      if (typeof prop === 'symbol' || prop in target)
        return target[prop as string];
      if (prop === '$transaction')
        return async (fn: (tx: unknown) => Promise<unknown>) => fn(proxy);
      // Nest probes a provider value for thenables; a double is not one.
      if (prop === 'then') return undefined;
      throw new Error(`exit path touched an unexpected model: ${String(prop)}`);
    },
  });
  const policy = (kind: string) =>
    t.employment_policy_versions.push({
      id: `policy-${kind}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      jurisdiction: 'KE',
      policy_kind: kind,
      version_no: 1,
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
      rules: {},
    });
  return { prisma: proxy, t, writes, staffUpdates, policy };
}

const exit = (type: string, extra: Row = {}) =>
  Object.assign(new CreateEmploymentTransitionDto(), {
    transition_type: type,
    intent_id: intent(),
    effective_date: '2026-11-30',
    jurisdiction: 'KE',
    evidence_ref: 'evidence/letter-1',
    ...extra,
  });

async function transitionService(prisma: unknown) {
  // The access fence is its own work item (FR-008, feature-16-exit-fence-row);
  // here it is a spy so each row can show the exit drove it exactly once.
  const fence = { fromTransition: jest.fn().mockResolvedValue(null) };
  const mod = await Test.createTestingModule({
    providers: [
      EmploymentTransitionService,
      EmploymentExitCustodyService,
      { provide: PrismaService, useValue: prisma },
      { provide: EmploymentExitFenceTrigger, useValue: fence },
    ],
  }).compile();
  return {
    svc: mod.get(EmploymentTransitionService),
    custody: mod.get(EmploymentExitCustodyService),
    fence,
  };
}

describe('feature 16 exit transition rows (US-16.5, US-16.6)', () => {
  it('feature 16 BP-EMPLOYMENT-RESIGN-001 FR-013: a resignation is recorded only on verified employee intent under the configured policy, keeps the requested effective date without a guessed notice period, and links its exit duties to that one transition', async () => {
    const s = store();
    const { svc } = await transitionService(s.prisma);

    // No policy for the jurisdiction: refused before any write.
    await expect(
      svc.record(
        E1,
        TENANT,
        SCOPE,
        exit('resignation', { verified_intent: true }),
        HR,
      ),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT_POLICY_NOT_CONFIGURED' },
    });
    s.policy('resignation');

    // A message or absence is not intent: refused, nothing written.
    await expect(
      svc.record(E1, TENANT, SCOPE, exit('resignation'), HR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT_INTENT_NOT_VERIFIED' },
    });
    expect(s.writes).toEqual([]);

    const dto = exit('resignation', { verified_intent: true });
    const fact = (await svc.record(E1, TENANT, SCOPE, dto, HR)) as Row;
    expect(fact).toMatchObject({
      transition_type: 'resignation',
      effective_date: new Date('2026-11-30T00:00:00.000Z'),
      policy_version_id: 'policy-resignation',
      recorded_by: HR,
    });
    // Only the resignation date moves; no termination or notice value appears.
    expect(s.staffUpdates).toHaveLength(1);
    expect(Object.keys(s.staffUpdates[0]).sort()).toEqual([
      'resignation_date',
      'updated_at',
    ]);
    expect(s.staffUpdates[0].resignation_date).toEqual(
      new Date('2026-11-30T00:00:00.000Z'),
    );
    expect(JSON.stringify(s.t.audit_logs)).not.toContain('evidence/letter-1');

    // Replaying the intent returns the fact; reusing it for another exit fails.
    expect(((await svc.record(E1, TENANT, SCOPE, dto, HR)) as Row).id).toBe(
      fact.id,
    );
    await expect(
      svc.record(
        E1,
        TENANT,
        SCOPE,
        Object.assign(new CreateEmploymentTransitionDto(), dto, {
          transition_type: 'retirement',
        }),
        HR,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(s.t.employment_transitions).toHaveLength(1);

    // Exit duties hang off this transition, one item per duty.
    const { custody } = await transitionService(s.prisma);
    const item = (await custody.open(
      E1,
      fact.id as string,
      TENANT,
      SCOPE,
      Object.assign(new CreateExitCustodyItemDto(), {
        intent_id: intent(),
        item_kind: 'asset_return',
      }),
      HR,
    )) as Row;
    expect(item).toMatchObject({
      exit_transition_id: fact.id,
      staff_id: E1,
      status: 'open',
    });
  });

  it('feature 16 BP-EMPLOYMENT-RETIRE-001 FR-015: retirement needs verified intent under the configured policy, an age on the record never ends employment, and the exit writes no payroll or custody state of its own while access is fenced only through the offboarding fence (FR-008)', async () => {
    const s = store();
    const { svc, fence } = await transitionService(s.prisma);
    s.policy('retirement');

    // The staff member is past any retirement age; that alone is refused.
    await expect(
      svc.record(E1, TENANT, SCOPE, exit('retirement'), HR),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT_INTENT_NOT_VERIFIED' },
    });
    expect(s.writes).toEqual([]);

    const fact = (await svc.record(
      E1,
      TENANT,
      SCOPE,
      exit('retirement', { verified_intent: true }),
      HR,
    )) as Row;
    expect(fact.policy_version_id).toBe('policy-retirement');
    expect(s.staffUpdates).toEqual([
      expect.objectContaining({
        termination_date: new Date('2026-11-30T00:00:00.000Z'),
        termination_reason: 'retirement',
      }),
    ]);
    expect(Object.keys(s.staffUpdates[0]).sort()).toEqual([
      'termination_date',
      'termination_reason',
      'updated_at',
    ]);
    // Payroll and custody reconcile separately: the exit itself wrote only its
    // fact, the dated staff column and the audit row. Access is fenced by the
    // offboarding fence the recorded exit drives (CTO ruling 2026-12-18).
    expect(s.writes).toEqual([
      'employment_transitions.create',
      'staff.updateMany',
      'audit_logs.create',
    ]);
    expect(fence.fromTransition).toHaveBeenCalledTimes(1);
    expect(fence.fromTransition.mock.calls[0][0]).toMatchObject({
      tenantId: TENANT,
      staffId: E1,
      transitionType: 'retirement',
      effectiveDate: '2026-11-30',
    });
  });

  it('feature 16 BP-EMPLOYMENT-TERMINATION-001 FR-017: exit types stay distinguishable, a resignation never writes dismissal or severance values, and an involuntary exit has no admitted path so it cannot take effect even with a policy, evidence and a second verifier', async () => {
    const s = store();
    const { svc } = await transitionService(s.prisma);
    s.policy('resignation');
    s.policy('dismissal');

    await svc.record(
      E1,
      TENANT,
      SCOPE,
      exit('resignation', { verified_intent: true }),
      HR,
    );
    expect(s.staffUpdates[0]).not.toHaveProperty('termination_date');
    expect(s.staffUpdates[0]).not.toHaveProperty('termination_reason');

    await expect(
      svc.record(
        E1,
        TENANT,
        SCOPE,
        exit('dismissal', { verified_intent: true, verified_by: VERIFIER }),
        HR,
      ),
    ).rejects.toMatchObject({
      response: { code: 'EMPLOYMENT_TRANSITION_NOT_ADMITTED' },
    });
    expect(s.t.employment_transitions.map((r) => r.transition_type)).toEqual([
      'resignation',
    ]);
    expect(s.staffUpdates).toHaveLength(1);
  });
  it('feature 16 BP-EMPLOYMENT-DEATH-CLOSE-001 FR-005 NOT_PROVEN (an unverified death report ends nothing, and a closure whose verified_by differs from the recorder records the fact with its evidence reference while writing no staff, account or pay change; only presence and distinctness of the verifier from the recorder are demonstrated, because employment-transition.rules.ts checks presence and inequality only and never that the verifier holds current authority)', async () => {
    const s = store();
    const { svc } = await transitionService(s.prisma);
    s.policy('death_closure');

    // An unverified message, and a report verified by its own recorder, are refused.
    for (const extra of [{}, { verified_by: HR }]) {
      await expect(
        svc.record(E1, TENANT, SCOPE, exit('death_closure', extra), HR),
      ).rejects.toMatchObject({
        response: { code: 'DEATH_CLOSURE_UNVERIFIED' },
      });
    }
    expect(s.writes).toEqual([]);

    const fact = (await svc.record(
      E1,
      TENANT,
      SCOPE,
      exit('death_closure', { verified_by: VERIFIER }),
      HR,
    )) as Row;
    expect(fact).toMatchObject({
      transition_type: 'death_closure',
      evidence_ref: 'evidence/letter-1',
      recorded_by: HR,
      verified_by: VERIFIER,
    });
    // No staff column, account or payroll write: estate and pay stay separate.
    expect(s.writes).toEqual([
      'employment_transitions.create',
      'audit_logs.create',
    ]);
    expect(JSON.stringify(s.t.audit_logs)).not.toContain('evidence/letter-1');
  });

  it("feature 16 BP-EMPLOYMENT-CONTRACT-END-001 FR-004 NOT_PROVEN (a contract end is refused without the bound contract date, on another date, or when the active employment's current terms were renewed or left open; dispute and required notice are still not checked because no bound record of either exists)", async () => {
    const s = store();
    const { svc, fence } = await transitionService(s.prisma);
    s.policy('contract_end');

    // No bound contract date: a clock or a missing document ends nothing.
    await expect(
      svc.record(E1, TENANT, SCOPE, exit('contract_end'), HR),
    ).rejects.toMatchObject({ response: { code: 'CONTRACT_TERMS_MISSING' } });
    s.t.staff[0].contract_end_date = new Date('2026-11-30T00:00:00.000Z');
    await expect(
      svc.record(
        E1,
        TENANT,
        SCOPE,
        exit('contract_end', { effective_date: '2026-12-01' }),
        HR,
      ),
    ).rejects.toMatchObject({
      response: { code: 'CONTRACT_END_DATE_MISMATCH' },
    });

    // A renewal is a newer version of the bound terms (append-only history):
    // an open-ended or later current version refuses the contract end.
    s.t.hr_employments.push({
      id: 'emp-1',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      staff_id: E1,
      status: 'active',
      current_version: 2,
      effective_to: new Date('2026-11-30T00:00:00.000Z'),
    });
    const version = {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      employment_id: 'emp-1',
      version: 2,
      effective_to: null as Date | null,
    };
    s.t.hr_employment_versions.push(version);
    for (const renewedTo of [null, new Date('2027-11-30T00:00:00.000Z')]) {
      version.effective_to = renewedTo;
      await expect(
        svc.record(E1, TENANT, SCOPE, exit('contract_end'), HR),
      ).rejects.toMatchObject({
        response: { code: 'CONTRACT_RENEWED_OR_TERMS_DIFFER' },
      });
    }
    expect(s.writes).toEqual([]);
    expect(fence.fromTransition).not.toHaveBeenCalled();

    // Current terms end on the date: the contract end is recorded and fenced.
    version.effective_to = new Date('2026-11-30T00:00:00.000Z');
    await svc.record(E1, TENANT, SCOPE, exit('contract_end'), HR);
    expect(s.writes).toEqual([
      'employment_transitions.create',
      'staff.updateMany',
      'audit_logs.create',
    ]);
    expect(fence.fromTransition).toHaveBeenCalledTimes(1);
  });
});
