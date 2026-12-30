/**
 * BP-ALUMNI-EVIDENCE-PENDING-READ-AC-001 and -RECEIPT-READ-AC-001 through the
 * real routes, guards and stored-grant adapter. Stood in: the session
 * (SupabaseGuard), the database, and the RELEASE FACTS that are closed today
 * (register cells, evidence release admission, receipt reader).
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  ADMIN,
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  FOREIGN,
  at,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AlumniOutcomesModule } from './alumni-outcomes.module';
import * as register from './alumni-outcomes-register';
import {
  EVIDENCE_RECEIPT_READER,
  EVIDENCE_RELEASE_ADMISSION,
  UnavailableEvidenceReceipts,
  type EvidenceReceiptReader,
} from './governed-evidence/evidence-contract';

jest.mock('./alumni-outcomes-register', () => {
  const actual = jest.requireActual<typeof register>(
    './alumni-outcomes-register',
  );
  return {
    ...actual,
    rowActivationBlockers: jest.fn(actual.rowActivationBlockers),
  };
});

type Row = Record<string, unknown>;
type Bound = { gt?: string | Date; in?: string[]; notIn?: string[] };
const isBound = (value: unknown): value is Bound =>
  typeof value === 'object' && value !== null && !(value instanceof Date);

/** Only the filters these reads send; anything else fails the test. */
function table(rows: Row[]) {
  return {
    findMany: jest.fn(
      ({ where, take }: { where: Record<string, unknown>; take: number }) =>
        Promise.resolve(
          rows
            .filter((row) =>
              Object.entries(where).every(([name, want]) => {
                if (!isBound(want)) return row[name] === want;
                return Object.entries(want).every(([op, bound]) => {
                  const value = row[name] as string | Date;
                  if (op === 'gt') return value > (bound as string | Date);
                  if (op === 'in')
                    return (bound as string[]).includes(String(value));
                  if (op === 'notIn')
                    return !(bound as string[]).includes(String(value));
                  throw new Error(`unmodelled operator: ${op}`);
                });
              }),
            )
            .sort((a, b) => String(a.id).localeCompare(String(b.id)))
            .slice(0, take),
        ),
    ),
  };
}

const id = (n: number) => `40000000-0000-4000-8000-00000000000${n}`;
const submission = (n: number, over: Row = {}): Row => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  family: 'METRIC_VALUES',
  subject_key: `subject-${n}`,
  policy_version_ref: 'policy-1',
  reason: 'scheduled',
  submitted_by: ADMIN,
  snapshot_at: at(-1),
  expires_at: at(5),
  receipt_digest: 'd'.repeat(64),
  payload: { secret: 'drafted' },
  ...over,
});

const reader: EvidenceReceiptReader = {
  loadVerified: () => Promise.resolve(null),
  listVerified: (_db, _ctx, _family, { after, take }) =>
    Promise.resolve(
      [1, 5, 9]
        .map((n) => ({
          id: id(n),
          snapshotAt: at(-1),
          expiresAt: at(5),
          policyVersionRef: 'policy-1',
          reason: 'scheduled',
        }))
        .filter((r) => !after || r.id > after)
        .slice(0, take),
    ),
};

let app: INestApplication;
let w: ReturnType<typeof world>;
let caller: Row;
const blockers = register.rowActivationBlockers as jest.Mock;

async function start(
  opts: { admitted?: boolean; receipts?: EvidenceReceiptReader } = {},
) {
  Object.assign(w.db, {
    alumni_evidence_submissions: table([
      submission(1),
      submission(2),
      submission(3),
      submission(4, { expires_at: at(-1) }),
      submission(5, { organization_id: SIBLING }),
      submission(6, { family: 'WIRE_PREREQUISITE' }),
      submission(7, { tenant_id: FOREIGN }),
    ]),
    alumni_evidence_publications: table([
      {
        id: id(8),
        tenant_id: TENANT,
        organization_id: SCHOOL,
        family: 'METRIC_VALUES',
        submission_id: id(2),
        expires_at: at(5),
      },
    ]),
  });
  const moduleRef = await Test.createTestingModule({
    imports: [AlumniOutcomesModule],
  })
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideProvider(EVIDENCE_RELEASE_ADMISSION)
    .useValue({ isAdmitted: () => Promise.resolve(opts.admitted ?? true) })
    .overrideProvider(EVIDENCE_RECEIPT_READER)
    .useValue(opts.receipts ?? reader)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: Row }>().user = caller;
        return true;
      },
    })
    .compile();
  app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
}

/** A grant-only holder: no role label row at all. */
function grantOnly(family = 'METRIC_VALUES') {
  w.db.user_roles.rows.length = 0;
  w.seed({ principal_id: PERSON, role: 'teacher', operations: [] });
  w.nominated({ operations: [approverOperation(family)] });
}

const get = (kind: string, school = SCHOOL, family = 'metric-values', q = '') =>
  request(app.getHttpServer()).get(
    `/alumni/outcomes/schools/${school}/evidence-${kind}/${family}${q}`,
  );

beforeEach(() => {
  w = world();
  caller = { sub: PERSON, tenant_id: TENANT };
  blockers.mockReturnValue([]);
});
afterEach(() => app?.close());

describe('pending submissions read', () => {
  it('AC-001 admits the stored named approver and pages unpublished, unexpired rows', async () => {
    grantOnly();
    await start();
    const first = await get('submissions', SCHOOL, 'metric-values', '?limit=1');
    expect(first.status).toBe(200);
    expect(first.body).toEqual({
      pagination: 'LIVE_KEYSET',
      data: [
        {
          submission_id: id(1),
          subject_key: 'subject-1',
          policy_version_ref: 'policy-1',
          reason: 'scheduled',
          submitted_by: ADMIN,
          snapshot_at: at(-1).toISOString(),
          expires_at: at(5).toISOString(),
        },
      ],
      next_cursor: id(1),
    });
    const rest = await get(
      'submissions',
      SCHOOL,
      'metric-values',
      `?after=${id(1)}`,
    );
    expect(rest.body.data.map((r: Row) => r.submission_id)).toEqual([id(3)]);
    expect(rest.body.next_cursor).toBeNull();
    await get('submissions', SCHOOL, 'metric-values', '?limit=101').expect(400);
  });
});

describe('verified receipts read', () => {
  it('AC-001 admits the stored named approver and marks what is submitted', async () => {
    grantOnly();
    await start();
    const res = await get('receipts', SCHOOL, 'metric-values', '?limit=2');
    expect(res.status).toBe(200);
    expect(
      res.body.data.map((r: Row) => [r.receipt_id, r.submitted]),
    ).toEqual([
      [id(1), true],
      [id(5), false],
    ]);
    expect(res.body.next_cursor).toBe(id(5));
    expect(Object.keys(res.body.data[0]).sort()).toEqual(
      [
        'expires_at',
        'policy_version_ref',
        'reason',
        'receipt_id',
        'snapshot_at',
        'submitted',
      ].sort(),
    );
  });

  it('AC-001 a reader that cannot list is unavailable, never empty', async () => {
    grantOnly();
    await start({ receipts: new UnavailableEvidenceReceipts() });
    const res = await get('receipts');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('ALUMNI.EVIDENCE.RECEIPTS_UNAVAILABLE');
  });
});

describe.each(['submissions', 'receipts'])('%s refusals', (kind) => {
  const refused = async (school = SCHOOL, family = 'metric-values') => {
    const res = await get(kind, school, family);
    expect(res.status).toBe(403);
    expect(res.body.data).toBeUndefined();
  };

  it('refuses the unnamed, another family, school or tenant and a support session', async () => {
    grantOnly();
    await start();
    await refused(SIBLING);
    await refused(SCHOOL, 'geography');
    caller = { sub: OTHER, tenant_id: TENANT };
    await refused();
    caller = { sub: PERSON, tenant_id: FOREIGN };
    await refused();
    caller = {
      sub: PERSON,
      tenant_id: TENANT,
      actorSub: ADMIN,
      impersonationSessionId: 'support-1',
    };
    await refused();
  });

  it('refuses a role label with no named grant', async () => {
    await start();
    await refused();
  });

  it('answers unavailable while the evidence release admission refuses', async () => {
    grantOnly();
    await start({ admitted: false });
    const res = await get(kind);
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('ALUMNI.EVIDENCE.RELEASE_DISABLED');
  });

  it('answers disabled with the register as it stands, and for an unknown family', async () => {
    grantOnly();
    await start();
    await get(kind, SCHOOL, 'wire-prerequisites').expect(404);
    blockers.mockImplementation(
      jest.requireActual<typeof register>('./alumni-outcomes-register')
        .rowActivationBlockers,
    );
    const res = await get(kind);
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('RELEASE.OPERATION.DISABLED');
  });
});
