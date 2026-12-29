/**
 * Feature 14 FR-003 (BP-BLUEPRINT-0031-001, BP-BLUEPRINT-0031-AC-001):
 * "a valid foreign UUID, null scope or forged global class MUST be denied
 * before disclosure by the backend and, independently, by subject-to-RLS
 * paths."
 *
 * Both halves use one table, sync_operation_intents:
 *  - backend: the sync status read by a caller-supplied intent UUID, and the
 *    sync intake boundary. Prisma runs as service_role and bypasses RLS, so
 *    these predicates stand alone;
 *  - subject to RLS: the whole checked-in migration chain replayed into PGlite,
 *    read as anon and authenticated (feature-14-fr-003-rls-runner.mjs).
 * The domain-persistence reads have their own FR-003 specs.
 */
import {
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { execFileSync } from 'child_process';
import { join } from 'path';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncOperationStatusService } from './sync-operation-status.service';

const ROW = 'feature 14 BP-BLUEPRINT-0031-001 FR-003';
const FIXTURE = {
  tenantA: '00000000-0000-4000-8000-0000000000a1',
  tenantB: '00000000-0000-4000-8000-0000000000b1',
  userA: '00000000-0000-4000-8000-0000000000a2',
  userB: '00000000-0000-4000-8000-0000000000b2',
  intentId: '00000000-0000-4000-8000-0000000000b3',
  recordId: '00000000-0000-4000-8000-0000000000b4',
};
const MIGRATIONS = join(__dirname, '../../../supabase/migrations');

type Row = Record<string, unknown>;
type Read = { rows?: number; error?: string };
interface Replay {
  census: {
    replayFailures: unknown[];
    tables: number;
    withoutRls: unknown[];
    schemaUsage: unknown[];
    clientReach: unknown[];
    definerReach: unknown[];
  };
  denied: Record<string, Read>;
  rowSecurityAlone: Record<string, Read>;
  maintenance: Read;
}

/** The intent table as the status read sees it: only the sent predicates. */
function statusService() {
  const stored: Row = {
    tenant_id: FIXTURE.tenantB,
    intent_id: FIXTURE.intentId,
    // The same principal id in the other tenant: only the tenant predicate
    // can keep this row from tenant A.
    principal_id: FIXTURE.userA,
    status: 'COMMITTED',
    operation_id: 'attendance_records.upsert',
    record_id: FIXTURE.recordId,
  };
  const findFirst = jest.fn(({ where }: { where: Row }) =>
    Promise.resolve(
      ['tenant_id', 'intent_id', 'principal_id'].every(
        (key) => where[key] === undefined || where[key] === stored[key],
      )
        ? stored
        : null,
    ),
  );
  const prisma = withOperationDefaults(
    { sync_operation_intents: { findFirst } },
    [{ role: 'teacher', organization_id: null }],
  );
  return { service: new SyncOperationStatusService(prisma), findFirst, prisma };
}

describe(`${ROW}: identifiers and missing tenant fields do not bypass isolation (backend)`, () => {
  it(`${ROW}: a valid intent UUID of another tenant is the same not-found as an unknown one`, async () => {
    const h = statusService();

    const own = await h.service.status(
      FIXTURE.intentId,
      FIXTURE.tenantB,
      FIXTURE.userA,
    );
    expect(own.record_id).toBe(FIXTURE.recordId);
    await expect(
      h.service.status(FIXTURE.intentId, FIXTURE.tenantA, FIXTURE.userA),
    ).rejects.toEqual(new NotFoundException('Intent not found'));
  });

  it(`${ROW}: a missing tenant scope is refused before the row is read`, async () => {
    const h = statusService();

    await expect(
      h.service.status(FIXTURE.intentId, '', FIXTURE.userA),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.findFirst).not.toHaveBeenCalled();
    expect(h.prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it.each([
    ['on the envelope', { scope_class: 'PLATFORM' }],
    ['as a tenant id on the envelope', { tenant_id: FIXTURE.tenantB }],
    ['inside the record', { payload: { scope_class: 'PLATFORM' } }],
  ])(
    `${ROW}: a forged global class %s is refused at the sync boundary`,
    async (_label, forged) => {
      const err: unknown = await new BrightPathValidationPipe()
        .transform(
          {
            operation_id: 'attendance_records.upsert',
            intent_id: FIXTURE.intentId,
            idempotency_key: 'fixture-key-0001',
            semantic_digest: 'a'.repeat(64),
            sequence: 1,
            dependencies: [],
            record_id: FIXTURE.recordId,
            payload: {},
            ...forged,
          },
          { type: 'body', metatype: SyncOperationRecordDto },
        )
        .then(
          () => null,
          (e: unknown) => e,
        );

      if (!(err instanceof HttpException)) {
        throw new Error('Expected the request boundary to refuse');
      }
      expect(err.getStatus()).toBe(400);
      expect(JSON.stringify(err.getResponse())).toMatch(
        /scope_class|tenant_id/,
      );
    },
  );
});

describe(`${ROW}: subject-to-RLS paths deny the same three, independently of the backend`, () => {
  let replay: Replay;

  beforeAll(() => {
    replay = JSON.parse(
      execFileSync(
        process.execPath,
        [
          join(__dirname, 'feature-14-fr-003-rls-runner.mjs'),
          MIGRATIONS,
          JSON.stringify(FIXTURE),
        ],
        { maxBuffer: 16 * 1024 * 1024 },
      ).toString(),
    ) as Replay;
  }, 600_000);

  it(`${ROW}: every public table has row security and no client role reaches any of them`, () => {
    const { census } = replay;
    expect(census.replayFailures).toEqual([]);
    // Not vacuous: the whole schema replayed.
    expect(census.tables).toBeGreaterThan(1000);
    expect(census.withoutRls).toEqual([]);
    expect(census.schemaUsage).toEqual([]);
    expect(census.clientReach).toEqual([]);
    expect(census.definerReach).toEqual([]);
  });

  it.each(['foreignTenant', 'nullScope', 'forgedGlobalClass', 'anonymous'])(
    `${ROW}: %s is refused the foreign row, and row security alone still shows nothing`,
    (actor) => {
      // Not vacuous: the row is there for the maintenance role.
      expect(replay.maintenance).toEqual({ rows: 1 });
      expect(replay.denied[actor]).toEqual({
        error: 'permission denied for schema public',
      });
      expect(replay.rowSecurityAlone[actor]).toEqual({ rows: 0 });
    },
  );
});
