import { Test } from '@nestjs/testing';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import {
  withinScheduledRun,
  type ScheduledRunProgress,
} from '../release-authority/scheduled-run-context.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from '../release-authority/scheduled-control-plane.catalogue';

interface Row {
  tenant_id: string;
  status: string;
  current_period_end: Date;
  trial_ends_at?: Date;
  cancel_at_period_end?: boolean;
}
const job = SCHEDULED_CONTROL_PLANE_JOBS[2];

it.each(['trial', 'trialing', 'cancelled'])(
  'bounds 1500 overdue %s expiries within the declared invocation ceiling',
  async (status) => {
    const rows = Array.from({ length: 1500 }, (_, index) => ({
      tenant_id: `expiry-${String(index).padStart(4, '0')}`,
      status,
      trial_ends_at: new Date('2020-01-01'),
      current_period_end: new Date('2020-01-01'),
      cancel_at_period_end: true,
    }));
    const f = await fixture(rows);
    try {
      const progress: ScheduledRunProgress = {};
      await f.run(progress);
      expect(f.writes.length + f.visited.length + 100).toBeLessThanOrEqual(
        job.bound,
      );
      expect(f.writes.length).toBeGreaterThan(0);
      expect(
        rows.filter((row) => row.status === status).length,
      ).toBeGreaterThan(0);
      expect(progress.indeterminate).toBe(true);
    } finally {
      await f.module.close();
    }
  },
);

it.each([1, 137, 499])(
  'shares the remaining dunning budget after %i expiries, including a partial final page',
  async (expiries) => {
    const rows = [
      ...Array.from({ length: expiries }, (_, index) => ({
        tenant_id: `expiry-${index}`,
        status: 'trial',
        trial_ends_at: new Date('2020-01-01'),
        current_period_end: new Date('2020-01-01'),
      })),
      ...Array.from({ length: 2001 }, (_, index) => ({
        tenant_id: `past-due-${String(index).padStart(4, '0')}`,
        status: 'past_due',
        current_period_end: new Date('2020-01-01'),
      })),
    ];
    const f = await fixture(rows);
    try {
      let cursor: string | null | undefined;
      for (let run = 0; run < 3; run++) {
        const before = f.visited.length;
        const written = f.writes.length;
        const progress: ScheduledRunProgress = { dunning_cursor: cursor };
        await f.run(progress);
        expect(
          f.visited.length - before + f.writes.length - written + 100,
        ).toBeLessThanOrEqual(job.bound);
        if (run === 0) {
          expect(f.writes).toHaveLength(expiries);
          expect(f.visited).toHaveLength(1000 - expiries);
          expect(progress.indeterminate).toBe(true);
        }
        cursor = progress.dunning_cursor;
      }
      expect(cursor).toBeNull();
      expect(f.visited).toHaveLength(2001);
      expect(new Set(f.visited).size).toBe(2001);
    } finally {
      await f.module.close();
    }
  },
);

it('executes oversized expiry and dunning through real Prisma and PGlite without exceeding 1100 items', () => {
  const output = execFileSync(
    process.execPath,
    [
      '-e',
      `
    require('ts-node/register/transpile-only');
    const assert = require('node:assert/strict');
    const { PGlite } = require('@electric-sql/pglite');
    const { Pool } = require('pg');
    const { PrismaPg } = require('@prisma/adapter-pg');
    const { PrismaClient } = require('@prisma/client');
    const { SubscriptionLifecycleService } = require('./src/subscriptions/subscription-lifecycle.service');
    const { withinScheduledRun } = require('./src/release-authority/scheduled-run-context.helper');
    const { SCHEDULED_CONTROL_PLANE_JOBS } = require('./src/release-authority/scheduled-control-plane.catalogue');
    (async () => {
      const db = new PGlite();
      const pool = new Pool();
      pool.query = async (config) => {
        const result = await db.query(config.text, config.values);
        return { fields: result.fields, rowCount: result.affectedRows,
          rows: result.rows.map(row => result.fields.map(field => {
            const value = row[field.name];
            return value instanceof Date ? value.toISOString() : value;
          })) };
      };
      pool.connect = async () => Object.assign(new (require('node:events').EventEmitter)(), { query: pool.query, release() {} });
      const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
      let visited = 0;
      let retries = 0;
      const service = new SubscriptionLifecycleService(prisma, {},
        { invalidateSubscriptionCaches: async () => {} },
        { getSettingsForCron: async () => { visited++; return { enabled: false }; } },
        { stop: async () => { retries++; return { outcome: 'not_configured' }; } });
      try {
        await db.exec(\`CREATE TABLE tenant_subscription (
          tenant_id uuid PRIMARY KEY, status text, trial_ends_at timestamptz,
          current_period_end timestamptz, cancel_at_period_end boolean, updated_at timestamptz,
          id uuid NOT NULL DEFAULT gen_random_uuid());
          CREATE TABLE tenants (id uuid PRIMARY KEY, timezone text);
          CREATE TABLE tenant_cancellations (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(), tenant_id uuid, subscription_id uuid,
            policy_id uuid, policy_version int DEFAULT 1, state text, requested_at timestamptz DEFAULT now(),
            notice_ends_at timestamptz DEFAULT now(), appeal_ends_at timestamptz DEFAULT now(),
            effective_at timestamptz DEFAULT now(), reactivation_eligible_until timestamptz DEFAULT now(),
            retained_paths text[] DEFAULT '{}', billing_stop_state text, billing_stop_effect_id uuid DEFAULT gen_random_uuid(),
            billing_stop_ref text, billing_stop_attempts int DEFAULT 0, reason text, requested_by uuid,
            intent_id text, request_digest text, version int DEFAULT 1, created_at timestamptz DEFAULT now());
          CREATE TABLE principal_transfer_requests (id uuid, tenant_id uuid, from_principal_id uuid,
            to_principal_id uuid, reason text, effective_date date, status text);
          INSERT INTO tenant_subscription
          SELECT ('10000000-0000-4000-8000-' || lpad(i::text,12,'0'))::uuid,
            CASE WHEN i <= 1500 THEN (ARRAY['trial','trialing','cancelled'])[1 + i % 3] ELSE 'past_due' END,
            '2020-01-01', '2020-01-01', true, now() FROM generate_series(1,3000) i;
          INSERT INTO tenant_subscription VALUES
            ('20000000-0000-4000-8000-000000000001', 'trial', '2100-01-01', '2100-01-01', true, now()),
            ('20000000-0000-4000-8000-000000000002', 'cancelled', '2020-01-01', '2020-01-01', false, now());\`);
        await db.exec(\`INSERT INTO tenants SELECT tenant_id, 'UTC' FROM tenant_subscription LIMIT 51;
          INSERT INTO tenant_cancellations (tenant_id, subscription_id, policy_id, state, billing_stop_state, reason, requested_by, intent_id, request_digest)
          SELECT id, gen_random_uuid(), gen_random_uuid(), 'scheduled', 'pending', 'fixture', gen_random_uuid(), id::text, 'fixture' FROM tenants;\`);
        let cursor;
        for (let run = 1; run <= 3; run++) {
          const progress = { dunning_cursor: cursor };
          const before = visited;
          const attempted = retries;
          const old = await prisma.tenant_subscription.count({ where: { status: 'expired' } });
          await withinScheduledRun(SCHEDULED_CONTROL_PLANE_JOBS[2], () => service.handleExpiration(), progress);
          const expired = await prisma.tenant_subscription.count({ where: { status: 'expired' } });
          assert.equal(expired - old, 500);
          assert.equal(retries - attempted, 50);
          assert.equal(visited - before + retries - attempted, 500);
          assert.ok(expired - old + visited - before + retries - attempted + 100 <= 1100);
          assert.equal(progress.indeterminate, true);
          cursor = progress.dunning_cursor;
        }
        assert.equal(await prisma.tenant_subscription.count({ where: { status: 'expired' } }), 1500);
        assert.equal(await prisma.tenant_subscription.count({ where: { status: 'trial' } }), 1);
        assert.equal(await prisma.tenant_subscription.count({ where: { status: 'cancelled' } }), 1);
        const totals = await db.query('SELECT sum(billing_stop_attempts)::int AS attempts FROM tenant_cancellations');
        assert.equal(totals.rows[0].attempts, 150);
        assert.equal(visited + retries, 1500);
        console.log('REAL_PRISMA_PGLITE expiry=1500 dunning=1350 retries=150 runs=3 max_items=1100 future_and_nonrenewal_preserved=true');
      } finally { await prisma.$disconnect(); await pool.end(); await db.close(); }
    })().catch(error => { console.error(error); process.exitCode = 1; });
  `,
    ],
    { cwd: join(__dirname, '../..'), encoding: 'utf8', timeout: 120000 },
  );
  expect(output).toContain(
    'REAL_PRISMA_PGLITE expiry=1500 dunning=1350 retries=150 runs=3 max_items=1100 future_and_nonrenewal_preserved=true',
  );
  process.stdout.write(output);
}, 130000);

async function fixture(rows: Row[]) {
  const writes: string[] = [];
  const visited: string[] = [];
  const prisma = {
    tenant_cancellations: { findMany: jest.fn().mockResolvedValue([]) },
    tenant_subscription: {
      count: jest.fn().mockResolvedValue(0),
      findMany: jest.fn(
        (args: { take: number; cursor?: { tenant_id: string } }) =>
          Promise.resolve(
            rows
              .filter(
                (row) =>
                  row.status === 'past_due' &&
                  (!args.cursor || row.tenant_id > args.cursor.tenant_id),
              )
              .sort((a, b) => a.tenant_id.localeCompare(b.tenant_id))
              .slice(0, args.take),
          ),
      ),
      updateMany: jest.fn(
        (args: {
          where: {
            status: string | { in: string[] };
            trial_ends_at?: { lt: Date };
            cancel_at_period_end?: boolean;
            current_period_end?: { lt: Date };
          };
          data: { status: string; updated_at: Date };
        }) => {
          const matches = rows.filter(
            (row) =>
              (typeof args.where.status === 'string'
                ? row.status === args.where.status
                : args.where.status.in.includes(row.status)) &&
              (!args.where.trial_ends_at ||
                (row.trial_ends_at &&
                  row.trial_ends_at < args.where.trial_ends_at.lt)) &&
              (!args.where.cancel_at_period_end || row.cancel_at_period_end) &&
              (!args.where.current_period_end ||
                row.current_period_end < args.where.current_period_end.lt),
          );
          for (const row of matches) {
            writes.push(row.tenant_id);
            row.status = args.data.status;
          }
          return Promise.resolve({ count: matches.length });
        },
      ),
    },
    $queryRaw: jest.fn((query: Prisma.Sql) => {
      if (!query.text.includes('WITH due AS')) return Promise.resolve([]);
      const now = query.values[0];
      const limit = query.values[2];
      if (!(now instanceof Date) || typeof limit !== 'number') {
        throw new Error('expiry query requires a clock and finite limit');
      }
      const due = rows
        .filter(
          (row) =>
            (['trial', 'trialing'].includes(row.status) &&
              row.trial_ends_at &&
              row.trial_ends_at < now) ||
            (row.status === 'cancelled' &&
              row.cancel_at_period_end &&
              row.current_period_end < now),
        )
        .sort((a, b) => a.tenant_id.localeCompare(b.tenant_id))
        .slice(0, limit);
      for (const row of due) {
        row.status = 'expired';
        writes.push(row.tenant_id);
      }
      return Promise.resolve([{ count: due.length }]);
    }),
  };
  const module = await Test.createTestingModule({
    providers: [
      SubscriptionLifecycleService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .useMocker(() => ({
      getSettingsForCron: jest.fn((tenant: string) => {
        visited.push(tenant);
        return Promise.resolve({ enabled: false });
      }),
      invalidateSubscriptionCaches: jest.fn().mockResolvedValue(undefined),
    }))
    .compile();
  const service = module.get(SubscriptionLifecycleService);
  return {
    module,
    prisma,
    writes,
    visited,
    run: (progress: ScheduledRunProgress = {}) =>
      withinScheduledRun(job, () => service.handleExpiration(), progress),
  };
}

it('INV-AUTHZ-157 bounds reviewed dunning pages and resumes every untouched tenant across runs', async () => {
  const rows = Array.from({ length: 2001 }, (_, index) => ({
    tenant_id: `tenant-${String(index).padStart(4, '0')}`,
    status: 'past_due',
    current_period_end: new Date('2020-01-01'),
  }));
  const f = await fixture(rows);
  try {
    const first: ScheduledRunProgress = {};
    await f.run(first);
    expect(f.visited).toHaveLength(1000);
    expect(f.prisma.tenant_subscription.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 500, orderBy: { tenant_id: 'asc' } }),
    );
    expect(first).toEqual({
      dunning_cursor: 'tenant-0999',
      indeterminate: true,
    });
    const second: ScheduledRunProgress = {
      dunning_cursor: first.dunning_cursor,
    };
    await f.run(second);
    expect(f.visited).toHaveLength(2000);
    expect(new Set(f.visited).size).toBe(2000);
    expect(second).toEqual({
      dunning_cursor: 'tenant-1999',
      indeterminate: true,
    });
    expect(f.prisma.$queryRaw).toHaveBeenCalledTimes(4);
    const third: ScheduledRunProgress = {
      dunning_cursor: second.dunning_cursor,
    };
    await f.run(third);
    expect(f.visited).toHaveLength(2001);
    expect(new Set(f.visited)).toEqual(
      new Set(rows.map((row) => row.tenant_id)),
    );
    expect(third).toEqual({ dunning_cursor: null });
    expect(f.writes).toEqual([]);
    process.stdout.write(
      'SCHEDULER_BOUND scheduler.subscriptions.lifecycle dunning_per_run=1000 tenants=2001 runs=3 skipped=0\n',
    );
    const fourth: ScheduledRunProgress = {
      dunning_cursor: third.dunning_cursor,
    };
    await f.run(fourth);
    expect(f.visited.slice(2001)).toEqual(
      rows.slice(0, 1000).map((row) => row.tenant_id),
    );
  } finally {
    await f.module.close();
  }
});

it('INV-AUTHZ-157 bounds both expiry predicates atomically without repeating expired items', async () => {
  const f = await fixture([
    {
      tenant_id: 'tenant-1',
      status: 'trial',
      current_period_end: new Date('2020-01-01'),
      trial_ends_at: new Date('2020-01-01'),
    },
    {
      tenant_id: 'tenant-2',
      status: 'cancelled',
      current_period_end: new Date('2020-01-01'),
      cancel_at_period_end: true,
    },
    {
      tenant_id: 'tenant-future',
      status: 'trialing',
      current_period_end: new Date('2100-01-01'),
      trial_ends_at: new Date('2100-01-01'),
    },
  ]);
  try {
    await f.run();
    await f.run();
    expect(f.writes).toEqual(['tenant-1', 'tenant-2']);
    expect(f.prisma.tenant_subscription.updateMany).toHaveBeenCalledTimes(0);
    expect(f.prisma.tenant_subscription.findMany).toHaveBeenCalledTimes(2);
    expect(f.prisma.$queryRaw.mock.calls[0][0].text).toContain(
      "status IN ('trial', 'trialing') AND trial_ends_at <",
    );
    expect(f.prisma.$queryRaw.mock.calls[0][0].text).toContain(
      "status = 'cancelled' AND cancel_at_period_end = true",
    );
  } finally {
    await f.module.close();
  }
});
