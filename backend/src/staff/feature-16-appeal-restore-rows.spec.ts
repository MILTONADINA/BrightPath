/**
 * Feature 16 appeal and restoration rows: FR-014 (BP-EMPLOYMENT-RESTORE-001)
 * proven, and FR-002 (BP-EMPLOYMENT-APPEAL-001) recorded as NOT_PROVEN with
 * its exact gap.
 *
 * Runs the production EmploymentAppealService and
 * EmploymentRestorationRemedyService over one stateful store. Any model the
 * appeal path has no business touching (user_roles writes, payroll, sessions)
 * throws, so a silently recreated grant or a payroll write fails the test.
 */
import { Test } from '@nestjs/testing';
import { EmploymentAppealService } from './employment-appeal.service';
import { EmploymentRestorationRemedyService } from './employment-restoration-remedy.service';
import {
  CreateEmploymentAppealDto,
  CreateEmploymentRestorationDto,
  ResolveEmploymentAppealDto,
} from './dto/employment-appeal.dto';
import { EmploymentRestorationRemedyReconcileDto } from './dto/employment-restoration-remedy.dto';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

type Row = Record<string, unknown>;

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const E2 = '00000000-0000-4000-8000-0000000000e2';
const D = '00000000-0000-4000-8000-0000000000d1';
const R = '00000000-0000-4000-8000-0000000000d2';
const H = '00000000-0000-4000-8000-0000000000d3';
const SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};

let n = 0;
const intent = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;

const plainMatch = (row: Row, where: Row = {}) =>
  Object.entries(where).every(
    ([k, v]) =>
      v === undefined ||
      (v !== null && typeof v === 'object' && !(v instanceof Date)) ||
      row[k] === v,
  );

function world() {
  const t: Record<string, Row[]> = {
    employment_transitions: [
      {
        id: 'transition-1',
        tenant_id: TENANT,
        staff_id: E2,
        recorded_by: D,
        transition_type: 'contract_end',
        effective_date: new Date('2026-11-30T00:00:00.000Z'),
        policy_version_id: 'policy-contract-end',
      },
    ],
    employment_appeals: [],
    employment_appeal_events: [],
    employment_restorations: [],
    employment_restoration_remedies: [],
    employment_decisions: [],
    audit_logs: [],
  };
  const writes: string[] = [];
  let seq = 0;
  const db: Record<string, unknown> = {
    staff: {
      findFirst: async ({ where }: { where: Row }) =>
        where.id === E2 ? { id: E2, organization_id: SCHOOL } : null,
    },
  };
  for (const name of Object.keys(t)) {
    db[name] = {
      findFirst: async ({
        where,
        orderBy,
        select,
      }: {
        where: Row;
        orderBy?: Row[];
        select?: Row;
      }) => {
        const hits = t[name].filter((r) => plainMatch(r, where));
        if (orderBy?.[0]?.version_no === 'desc')
          hits.sort(
            (a, b) => (b.version_no as number) - (a.version_no as number),
          );
        const hit = hits[0];
        if (!hit) return null;
        return select
          ? Object.fromEntries(Object.keys(select).map((k) => [k, hit[k]]))
          : { ...hit };
      },
      findMany: async ({ where }: { where: Row }) =>
        t[name].filter((r) => plainMatch(r, where)).map((r) => ({ ...r })),
      create: async ({ data }: { data: Row }) => {
        writes.push(`${name}.create`);
        const row = { id: `${name}-${++seq}`, outcome: null, ...data };
        t[name].push(row);
        return { ...row };
      },
      createMany: async ({ data }: { data: Row[] }) => {
        writes.push(`${name}.createMany`);
        for (const d of data)
          t[name].push({
            id: `${name}-${++seq}`,
            status: 'pending',
            reason: null,
            reconciled_by: null,
            reconciled_at: null,
            reconcile_intent_id: null,
            ...d,
          });
        return { count: data.length };
      },
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        writes.push(`${name}.updateMany`);
        const hits = t[name].filter(
          (r) =>
            plainMatch(r, where) &&
            Object.entries(where).every(([k, v]) => v !== null || r[k] == null),
        );
        hits.forEach((r) => Object.assign(r, data));
        return { count: hits.length };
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
      throw new Error(
        `appeal path touched an unexpected model: ${String(prop)}`,
      );
    },
  });
  return { prisma: proxy, t, writes };
}

async function providersOver(prisma: unknown) {
  const mod = await Test.createTestingModule({
    providers: [
      EmploymentAppealService,
      EmploymentRestorationRemedyService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  return {
    appeals: mod.get(EmploymentAppealService),
    remedies: mod.get(EmploymentRestorationRemedyService),
  };
}

const openDto = () =>
  Object.assign(new CreateEmploymentAppealDto(), {
    intent_id: intent(),
    appealed_transition_id: 'transition-1',
  });
const resolveDto = (extra: Row = {}) =>
  Object.assign(new ResolveEmploymentAppealDto(), {
    intent_id: intent(),
    outcome: 'upheld',
    ...extra,
  });
const restoreDto = (remedies: string[]) =>
  Object.assign(new CreateEmploymentRestorationDto(), {
    intent_id: intent(),
    remedies,
  });

async function upheldAppeal(w: ReturnType<typeof world>) {
  const { appeals } = await providersOver(w.prisma);
  const appeal = (await appeals.open(
    E2,
    TENANT,
    SCOPE,
    openDto(),
    H,
  )) as Row;
  await appeals.resolve(
    appeal.id as string,
    TENANT,
    SCOPE,
    resolveDto(),
    R,
  );
  return { appeals, appeal };
}

describe('feature 16 appeal and restoration rows (US-16.4)', () => {
  it('feature 16 BP-EMPLOYMENT-RESTORE-001 FR-014: a restoration after an upheld appeal is a new linked record with one pending remedy per kind, leaves the original transition and appeal history in place, recreates no access grant and reconciles each remedy by its own act', async () => {
    const w = world();
    const { appeals, appeal } = await upheldAppeal(w);
    const transitionBefore = { ...w.t.employment_transitions[0] };

    // The deciding actor cannot record the restoration of their own decision.
    await expect(
      appeals.restore(
        appeal.id as string,
        TENANT,
        SCOPE,
        restoreDto(['employment']),
        D,
      ),
    ).rejects.toMatchObject({
      response: { code: 'RESTORATION_DECIDING_ACTOR' },
    });

    const restoration = (await appeals.restore(
      appeal.id as string,
      TENANT,
      SCOPE,
      restoreDto(['employment', 'access', 'custody', 'payroll']),
      H,
    )) as { id: string; appeal_id: string; remedies: Row[] };

    expect(restoration.appeal_id).toBe(appeal.id);
    expect(
      restoration.remedies
        .map((r) => [r.kind, r.status, r.requires_separate_grant])
        .sort(),
    ).toEqual([
      ['access', 'pending', true],
      ['custody', 'pending', false],
      ['employment', 'pending', false],
      ['payroll', 'pending', false],
    ]);
    // History is appended, never rewritten; the transition is untouched.
    expect(w.t.employment_transitions[0]).toEqual(transitionBefore);
    expect(
      w.t.employment_appeal_events.map((e) => [e.version_no, e.event_kind]),
    ).toEqual([
      [1, 'received'],
      [2, 'resolved'],
      [3, 'restored'],
    ]);
    // No grant, payroll or transition write happened anywhere.
    expect(
      w.writes.filter(
        (x) =>
          !x.startsWith('employment_appeal') &&
          !x.startsWith('employment_restoration') &&
          !x.startsWith('audit_logs'),
      ),
    ).toEqual([]);

    // Each remedy is reconciled separately; the others stay pending.
    const { remedies } = await providersOver(w.prisma);
    const access = restoration.remedies.find((r) => r.kind === 'access')!;
    await remedies.reconcile(
      restoration.id,
      access.id as string,
      TENANT,
      SCOPE,
      Object.assign(new EmploymentRestorationRemedyReconcileDto(), {
        intent_id: intent(),
        reason: 'reason/grant-reviewed',
      }),
      H,
    );
    expect(
      w.t.employment_restoration_remedies.map((r) => [r.kind, r.status]),
    ).toEqual([
      ['employment', 'pending'],
      ['access', 'reconciled'],
      ['custody', 'pending'],
      ['payroll', 'pending'],
    ]);
  });

  it('feature 16 BP-EMPLOYMENT-APPEAL-001 FR-002 NOT_PROVEN (the deciding actor cannot open or review the appeal and the appealed transition is versioned, but neither the appeal nor its resolution records the employee permitted response or the reviewer reasons: ResolveEmploymentAppealDto carries only intent_id and outcome)', async () => {
    const w = world();
    const { appeals } = await providersOver(w.prisma);

    await expect(
      appeals.open(
        E2,
        TENANT,
        SCOPE,
        openDto(),
        D,
      ),
    ).rejects.toMatchObject({ response: { code: 'APPEAL_DECIDING_ACTOR' } });

    const appeal = (await appeals.open(
      E2,
      TENANT,
      SCOPE,
      openDto(),
      H,
    )) as Row;
    await expect(
      appeals.resolve(
        appeal.id as string,
        TENANT,
        SCOPE,
        resolveDto(),
        D,
      ),
    ).rejects.toMatchObject({ response: { code: 'APPEAL_REVIEWER_CONFLICT' } });

    await appeals.resolve(
      appeal.id as string,
      TENANT,
      SCOPE,
      resolveDto({
        reasons: 'reason/notice-defective',
        employee_response: 'response/e2-statement',
      }),
      R,
    );
    // The gap: the versioned history keeps the transition and outcome only.
    const recorded = JSON.stringify([
      w.t.employment_appeals,
      w.t.employment_appeal_events,
    ]);
    expect(recorded).not.toContain('reason/notice-defective');
    expect(recorded).not.toContain('response/e2-statement');
    expect(
      w.t.employment_appeal_events.map((e) => Object.keys(e.snapshot as Row)),
    ).toEqual([
      [
        'appealed_transition_id',
        'transition_type',
        'effective_date',
        'policy_version_id',
      ],
      ['outcome'],
    ]);
  });
});
