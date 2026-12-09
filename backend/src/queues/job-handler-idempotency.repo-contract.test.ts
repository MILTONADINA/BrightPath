import { execFileSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { Test } from '@nestjs/testing';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CRON_JOBS } from '../cli/cron-jobs';
import { JOB_PAYLOAD_KINDS } from './job-payload.helper';
import { JOB_OPERATION_POLICIES } from './job-operation-policy';
import {
  QUEUED_HANDLER_IDEMPOTENCY,
  SCHEDULED_HANDLER_IDEMPOTENCY,
  INTERNAL_TRIGGER_IDEMPOTENCY,
  type HandlerIdempotency,
} from './job-handler-idempotency.contract';
import { dispatchExternalDeliveryOnce } from './job-external-effect.helper';
import { JobLeaseLostError } from './job-lease.helper';
import { cronGuardedRoutes } from './job-handler-registry.spec-helper';

const ID = '11111111-1111-4111-8111-111111111111';
const TOKEN = '22222222-2222-4222-8222-222222222222';
const markerKinds = [...JOB_PAYLOAD_KINDS].filter(
  (kind) => JOB_OPERATION_POLICIES[kind.split('/')[0]]?.external,
);

type Step = { sql: string; values?: unknown[] };
type Result = { rows?: Record<string, unknown>[]; error?: string };
function runSql(steps: Step[]): Result[] {
  return JSON.parse(
    execFileSync(
      process.execPath,
      [join(__dirname, 'scale-pglite-runner.mjs')],
      {
        input: JSON.stringify(steps),
      },
    ).toString(),
  ) as Result[];
}

async function captureBoundary(kind: string, held: boolean) {
  const statements: Prisma.Sql[] = [];
  const order: string[] = [];
  let committed = false;
  const query = jest.fn(async (q: Prisma.Sql) => {
    statements.push(q);
    return held ? [{ id: ID }] : [];
  });
  const update = jest.fn(async () => {
    order.push('marker');
    return {};
  });
  const tx = { $queryRaw: query, job_queue: { update } };
  const module = await Test.createTestingModule({
    providers: [
      {
        provide: PrismaService,
        useValue: {
          $transaction: async (
            work: (client: typeof tx) => Promise<unknown>,
          ) => {
            const result = await work(tx);
            committed = true;
            return result;
          },
        },
      },
    ],
  }).compile();
  const effect = jest.fn(async () => {
    expect(committed).toBe(true);
    order.push('effect');
    throw new Error('outcome lost');
  });
  const [queue, name] = kind.split('/');
  const work = dispatchExternalDeliveryOnce(
    module.get(PrismaService),
    {
      id: ID,
      queue,
      name,
      tenant_id: null,
      lease_token: TOKEN,
      payload: {},
    },
    effect,
    jest.fn(),
  );
  if (held) await expect(work).resolves.toBe('failed');
  else await expect(work).rejects.toBeInstanceOf(JobLeaseLostError);
  await module.close();
  return { statements, effect, order };
}

function checkDeclaration(value: HandlerIdempotency) {
  if (value.kind === 'OPEN') {
    expect(value.site).toMatch(/^backend\/src\/.+:\d+$/);
    expect(value.doubleEffect.length).toBeGreaterThan(40);
  } else {
    expect(existsSync(join(__dirname, '..', value.proof))).toBe(true);
    expect(
      value.kind === 'marker' ? value.marker.length : value.reason.length,
    ).toBeGreaterThan(40);
  }
}

describe('INV-CONC-067 registry-derived handler idempotency contract', () => {
  it('classifies every queued kind and every scheduled handler, with no wildcard exemption', () => {
    expect(Object.keys(QUEUED_HANDLER_IDEMPOTENCY).sort()).toEqual(
      [...JOB_PAYLOAD_KINDS].sort(),
    );
    expect(Object.keys(SCHEDULED_HANDLER_IDEMPOTENCY).sort()).toEqual(
      CRON_JOBS.map((j) => j.name).sort(),
    );
    expect(cronGuardedRoutes(join(__dirname, '..'))).toEqual(
      [
        ...CRON_JOBS.map(
          (j) => `GET ${j.vercelPath.replace(/^\/api\/v1/, '')}`,
        ),
        ...Object.keys(INTERNAL_TRIGGER_IDEMPOTENCY),
      ].sort(),
    );
    for (const declaration of [
      ...Object.values(QUEUED_HANDLER_IDEMPOTENCY),
      ...Object.values(SCHEDULED_HANDLER_IDEMPOTENCY),
      ...Object.values(INTERNAL_TRIGGER_IDEMPOTENCY),
    ]) {
      checkDeclaration(declaration);
    }
    expect(markerKinds).toHaveLength(5);
    expect(
      Object.values(SCHEDULED_HANDLER_IDEMPOTENCY).filter(
        (c) => c.kind === 'OPEN',
      ),
    ).toHaveLength(4);
    const open = [
      ...Object.entries(SCHEDULED_HANDLER_IDEMPOTENCY),
      ...Object.entries(INTERNAL_TRIGGER_IDEMPOTENCY),
    ].filter(([, value]) => value.kind === 'OPEN');
    console.info(
      `HANDLER_CENSUS queued=${JOB_PAYLOAD_KINDS.size} scheduled=${CRON_JOBS.length} internalTriggers=${Object.keys(INTERNAL_TRIGGER_IDEMPOTENCY).length} OPEN=${open.length}`,
    );
    for (const [name, value] of open) {
      if (value.kind === 'OPEN')
        console.info(`OPEN ${name} ${value.site}: ${value.doubleEffect}`);
    }
  });

  it.each(markerKinds)(
    '%s checks and commits a marker before its processor, and a failed check sends nothing',
    async (kind) => {
      expect(QUEUED_HANDLER_IDEMPOTENCY[kind].kind).toBe('marker');
      const denied = await captureBoundary(kind, false);
      expect(denied.effect).not.toHaveBeenCalled();
      const admitted = await captureBoundary(kind, true);
      expect(admitted.order.slice(0, 2)).toEqual(['marker', 'effect']);
      expect(admitted.effect).toHaveBeenCalledTimes(1);
    },
  );

  it.each(markerKinds)(
    '%s actual SQL refuses an already-started effect even under the same live lease',
    async (kind) => {
      const captured = await captureBoundary(kind, false);
      const q = captured.statements[0];
      expect(q).toBeDefined();
      const check: Step = { sql: q.text, values: q.values };
      const results = runSql([
        {
          sql: `CREATE TABLE job_queue (id uuid PRIMARY KEY, lease_token uuid, status text, effect_state text, lease_expires_at timestamptz);
        INSERT INTO job_queue VALUES ('${ID}', '${TOKEN}', 'processing', NULL, now() + interval '1 hour');`,
        },
        check,
        {
          sql: `UPDATE job_queue SET status='dispatching', effect_state='dispatched'`,
        },
        check,
        {
          sql: `UPDATE job_queue SET status='processing', effect_state='indeterminate'`,
        },
        check,
        {
          sql: `UPDATE job_queue SET effect_state=NULL, lease_expires_at=now()-interval '1 second'`,
        },
        check,
        {
          sql: `UPDATE job_queue SET lease_expires_at=now()+interval '1 hour', lease_token=gen_random_uuid()`,
        },
        check,
        {
          sql: `UPDATE job_queue SET lease_token='${TOKEN}', effect_state='none'`,
        },
        check,
      ]);
      expect(results.filter((r) => r.error)).toEqual([]);
      expect(results[1].rows).toEqual([{ id: ID }]);
      for (const index of [3, 5, 7, 9]) expect(results[index].rows).toEqual([]);
      expect(results[11].rows).toEqual([{ id: ID }]);
    },
  );
});
