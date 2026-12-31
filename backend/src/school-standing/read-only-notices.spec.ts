import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { AdmissionsOutboxRelayService } from '../admissions/admissions-outbox-relay.service';
import { AssetJourneyAdvisoriesJob } from '../assets/journeys/asj-advisories.job';
import { TertiaryNoticeDispatchService } from '../attendance/tertiary-notice-dispatch.service';
import { CommOutboxWorkerService } from '../communication/outbox/comm-outbox-worker.service';
import {
  account,
  scope,
} from '../tenancy-lifecycle/trial-lifecycle.spec-helper';
import { SchoolStanding } from './school-standing.service';

// The advisory operation is not admitted by any profile yet; admit it here only.
jest.mock('../assets/journeys/asj-admission.guard', () => ({
  ...jest.requireActual<object>('../assets/journeys/asj-admission.guard'),
  isAssetJourneyOperationAdmitted: () => true,
}));

const HELD = scope.tenantId;
const OPEN = '11111111-1111-4111-8111-1111111111bb';
const ended = account().endsAt;

/** HELD is past its trial; OPEN has no trial record at all. */
function standingAt(at: Date, admitted = true) {
  const query = jest.fn(() => Promise.resolve([account()]));
  return {
    query,
    standing: new SchoolStanding(
      { $queryRaw: query as never },
      {
        assertPractice: () => {
          if (!admitted) throw new Error('not practice');
        },
      },
      { now: () => at },
    ),
  };
}

type TenantFilter = { tenant_id?: { notIn?: string[] } } | undefined;
const keep = <T extends { tenant_id: string }>(
  rows: T[],
  where: TenantFilter,
) => rows.filter((row) => !where?.tenant_id?.notIn?.includes(row.tenant_id));
const both = [{ tenant_id: HELD }, { tenant_id: OPEN }];

type Statement = { text: string; values?: unknown[] };
const onPostgres = (statements: Statement[]) =>
  JSON.parse(
    execFileSync(
      process.execPath,
      [join(__dirname, 'testing', 'pglite-statements.mjs')],
      { input: JSON.stringify(statements), encoding: 'utf8' },
    ),
  ) as Record<string, unknown>[][];

const cases = [
  ['past the trial', ended, true, [OPEN]],
  ['during the trial', account().startsAt, true, [HELD, OPEN]],
  ['outside a practice runtime', ended, false, [HELD, OPEN]],
] as const;

describe('INV-AUTHZ-563 the schools whose notices are held', () => {
  it.each(cases)('names them %s', async (_name, at, admitted, sent) => {
    const { standing, query } = standingAt(at, admitted);
    await expect(standing.writeBlockedTenants()).resolves.toEqual(
      sent.length === 1 ? [HELD] : [],
    );
    if (!admitted) expect(query).not.toHaveBeenCalled();
  });
});

describe('INV-AUTHZ-563 outbound school notices', () => {
  it.each(cases)(
    'admission notices %s: only the selected schools are claimed',
    async (_name, at, admitted, sent) => {
      const claimed: string[] = [];
      const rows = both.map((row, index) => ({
        ...row,
        id: `row-${index}`,
        organization_id: scope.schoolId,
        event_type: 'x',
        aggregate_type: 'x',
        aggregate_id: 'x',
        attempts: 0,
      }));
      const service = new AdmissionsOutboxRelayService(
        {
          admission_outbox: {
            findMany: (args: { where: TenantFilter }) =>
              Promise.resolve(keep(rows, args.where)),
            updateMany: (args: { where: { tenant_id: string } }) => {
              claimed.push(args.where.tenant_id);
              return Promise.resolve({ count: 0 });
            },
          },
        } as never,
        [],
        standingAt(at, admitted).standing,
      );
      await service.sweep(at);
      expect(claimed).toEqual(sent);
    },
  );

  it.each(cases)(
    'attendance notices %s: only the selected scopes are claimed',
    async (_name, at, admitted, sent) => {
      const opened: string[] = [];
      const rows = both.map((row) => ({
        ...row,
        organization_id: scope.schoolId,
      }));
      const service = new TertiaryNoticeDispatchService(
        {
          attendance_notice_deliveries: {
            findMany: (args: { where: TenantFilter }) =>
              Promise.resolve(keep(rows, args.where)),
          },
        } as never,
        [],
        standingAt(at, admitted).standing,
      );
      jest.spyOn(service, 'dispatchScope').mockImplementation((s) => {
        opened.push(s.tenantId);
        return Promise.resolve({
          claimed: 0,
          delivered: 0,
          denied: 0,
          denials: {},
        });
      });
      await service.dispatchDue(at);
      expect(opened).toEqual(sent);
    },
  );

  it.each(cases)(
    'school messages %s: the held rows stay queued and untouched',
    async (_name, at, admitted, sent) => {
      const statements: Statement[] = [];
      const store = {
        $queryRaw: (statement: Statement) => {
          statements.push(statement);
          return Promise.resolve([]);
        },
        $transaction: (work: (tx: unknown) => unknown) => work(store),
      };
      const worker = new CommOutboxWorkerService(
        store as never,
        { current: () => ({ provider: 'sandbox' }) as never },
        {} as never,
        standingAt(at, admitted).standing,
      );
      await worker.drain();
      const claim = statements.find(({ text }) => text.includes('WITH picked'));
      // The committed claim statement, on a real PostgreSQL engine.
      const [, , claimed, rows] = onPostgres([
        {
          text: `CREATE TABLE public.comm_outbox (
            id text PRIMARY KEY, tenant_id uuid, organization_id uuid,
            purpose text, recipient_relationship_id text, body text,
            generation int DEFAULT 0, enqueued_by text, effect_id text,
            message_id text, recipient_operation_id text, budget_version int,
            state text,
            not_before timestamptz, created_at timestamptz DEFAULT now(),
            lease_expires_at timestamptz, updated_at timestamptz)`,
        },
        {
          text: `INSERT INTO public.comm_outbox (id, tenant_id, purpose, state)
            VALUES ('held', $1, 'payer_notices', 'queued'),
                   ('open', $2, 'payer_notices', 'queued')`,
          values: [HELD, OPEN],
        },
        { text: claim!.text, values: claim!.values },
        {
          text: `SELECT id, state, generation FROM public.comm_outbox ORDER BY id`,
        },
      ]);
      expect(claimed.map((row) => row.tenant_id)).toEqual(
        expect.arrayContaining([...sent]),
      );
      expect(claimed).toHaveLength(sent.length);
      if (sent.length === 1)
        expect(rows[0]).toEqual({
          id: 'held',
          state: 'queued',
          generation: 0,
        });
    },
  );

  it.each(cases)(
    'stock advisories %s: only the selected schools are evaluated',
    async (_name, at, admitted, sent) => {
      const job = new AssetJourneyAdvisoriesJob(
        {} as never,
        {} as never,
        standingAt(at, admitted).standing,
      );
      jest
        .spyOn(job, 'scopePage')
        .mockResolvedValue(
          both.map((row) => ({ ...row, organization_id: scope.schoolId })),
        );
      const evaluated: string[] = [];
      jest.spyOn(job, 'evaluateScope').mockImplementation((s) => {
        evaluated.push(s.tenant_id);
        return Promise.resolve(0);
      });
      const run = await job.run();
      expect([run.admitted, evaluated, run.scopes]).toEqual([
        true,
        sent,
        sent.length,
      ]);
    },
  );
});
