import {
  ExecutionContext,
  INestApplication,
  ServiceUnavailableException,
  Type,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { SupabaseGuard } from '../auth/supabase.guard';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
} from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  ParticipationDefinitionApprover,
  ParticipationDefinitionApproverDirectory,
} from './participation-definition-approver.port';
import { ParticipationDefinitionController } from './participation-definition.controller';
import { ParticipationDefinitionLifecycleModule } from './participation-definition-lifecycle.module';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));

type Row = Record<string, unknown>;
interface Query {
  where: Row;
  take?: number;
  cursor?: { id: string };
  skip?: number;
  orderBy?: unknown;
}

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '10000000-0000-4000-8000-000000000002';
const OTHER_SCHOOL = '10000000-0000-4000-8000-000000000003';
const FOREIGN_SCHOOL = '10000000-0000-4000-8000-000000000004';
const AUTHOR = '10000000-0000-4000-8000-00000000000a';
const REVIEWER = '10000000-0000-4000-8000-00000000000b';
const id = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** In-memory delegate: equality, `{ in }`, `{ not: null }`, cursor and take. */
function table(rows: Row[]) {
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, value]) => {
      if (value === null || typeof value !== 'object')
        return row[key] === value;
      return 'in' in value
        ? (value.in as unknown[]).includes(row[key])
        : row[key] !== null;
    });
  const select = ({ where, take, cursor, skip }: Query) => {
    let found = rows.filter((row) => matches(row, where));
    if (cursor)
      found = found.slice(
        found.findIndex((row) => row.id === cursor.id) + (skip ?? 0),
      );
    return take === undefined ? found : found.slice(0, take);
  };
  return {
    findFirst: jest.fn((query: Query) =>
      Promise.resolve(select(query)[0] ?? null),
    ),
    findMany: jest.fn((query: Query) => Promise.resolve(select(query))),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = {
        id: id(900 + rows.length),
        created_at: new Date(),
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

const draftRow = (n: number, organizationId = SCHOOL): Row => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: organizationId,
  intent_id: id(500 + n),
  created_by: AUTHOR,
  code: `count-${n}`,
  inputs: ['materials_opened'],
  window_days: 7,
  formula_ref: 'raw_count_sum',
  permitted_use: 'school counts',
  effective_from: new Date('2099-01-01'),
  effective_to: null,
  base_definition_id: null,
  reason: 'proposal',
  evidence_ref: 'record',
  evidence_provenance: 'minutes',
  created_at: new Date('2026-12-22'),
});
const versionRow = (n: number, extra: Row = {}): Row => ({
  id: id(n),
  tenant_id: TENANT,
  organization_id: SCHOOL,
  code: 'count',
  version_no: n,
  inputs: ['materials_opened'],
  window_days: 7,
  formula_ref: 'raw_count_sum',
  permitted_use: 'school counts',
  approved_by: REVIEWER,
  effective_from: new Date('2099-01-01'),
  effective_to: null,
  created_at: new Date('2026-12-22'),
  ...extra,
});

const draftBody = {
  intent_id: id(700),
  code: 'count',
  inputs: ['materials_opened'],
  window_days: 7,
  formula_ref: 'raw_count_sum',
  permitted_use: 'school counts',
  effective_from: '2099-01-01T00:00:00.000Z',
  reason: 'proposal',
  evidence_ref: 'record',
  evidence_provenance: 'minutes',
};
const publicationBody = {
  intent_id: id(800),
  reason: 'reviewed',
  evidence_ref: 'review',
  evidence_provenance: 'reviewer record',
};

const drafts = '/analytics/participation/definition-drafts';
const versions = '/analytics/participation/definition-versions';
const school = { schoolId: SCHOOL };

describe('Feature 63 FR-017/FR-018 definition ceremony routes', () => {
  let app: INestApplication<App>;
  let actor = AUTHOR;
  const rows = {
    drafts: [] as Row[],
    definitions: [] as Row[],
    receipts: [] as Row[],
  };
  const approvers = { isNamedApprover: jest.fn() };
  const directory = { hasNamedApprover: jest.fn() };
  const tx = {
    $executeRaw: jest.fn(),
    schools: table([
      { tenant_id: TENANT, organization_id: SCHOOL },
      { tenant_id: TENANT, organization_id: OTHER_SCHOOL },
      { tenant_id: id(1), organization_id: FOREIGN_SCHOOL },
    ]),
    participation_definition_drafts: table(rows.drafts),
    participation_indicator_definitions: table(rows.definitions),
    participation_definition_publications: table(rows.receipts),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ParticipationDefinitionLifecycleModule],
    })
      .overrideProvider(PrismaService)
      .useValue({
        ...tx,
        $transaction: (work: (client: typeof tx) => Promise<unknown>) =>
          work(tx),
      })
      .overrideProvider(ParticipationDefinitionApprover)
      .useValue(approvers)
      .overrideProvider(ParticipationDefinitionApproverDirectory)
      .useValue(directory)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (ctx: ExecutionContext) => {
          ctx.switchToHttp().getRequest<{ user: unknown }>().user = {
            sub: actor,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    await app.init();
  });
  afterAll(() => app.close());
  beforeEach(() => {
    actor = AUTHOR;
    for (const list of Object.values(rows)) list.splice(0);
    jest.clearAllMocks();
    approvers.isNamedApprover.mockResolvedValue(true);
    directory.hasNamedApprover.mockResolvedValue(true);
    jest.mocked(writeAuditWithFact).mockReset();
  });

  const http = () => request(app.getHttpServer());

  it('drafts, lists as DRAFT, publishes and lists the version', async () => {
    const created = await http()
      .post(drafts)
      .query(school)
      .send(draftBody)
      .expect(201);
    const { draftId } = created.body as { draftId: string };
    const before = await http().get(drafts).query(school).expect(200);
    expect(before.body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      data: [{ draftId, status: 'DRAFT', createdBy: AUTHOR }],
      meta: { limit: 25, hasMore: false, nextCursor: null },
    });
    actor = REVIEWER;
    const published = await http()
      .post(`${drafts}/${draftId}/publication`)
      .query(school)
      .send(publicationBody)
      .expect(201);
    expect(published.body).toEqual({ definitionId: draftId, versionNo: 1 });
    const after = await http().get(drafts).query(school).expect(200);
    expect(after.body).toMatchObject({ data: [{ status: 'PUBLISHED' }] });
    const list = await http().get(versions).query(school).expect(200);
    expect(list.body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      data: [{ definitionId: draftId, version: 1, approvedBy: REVIEWER }],
    });
    // Each route is projected onto a DTO that declares every key it sends.
    for (const [handler, body] of [
      ['draft', created.body],
      ['publish', published.body],
      ['listDrafts', after.body],
      ['listVersions', list.body],
    ] as const) {
      const dto = Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        ParticipationDefinitionController.prototype[handler],
      ) as Type<unknown>;
      expect(dto).toBeDefined();
      expect(projectResponse(dto, body)).toEqual(body);
    }
  });

  it('keeps one intent when a retry changes the letter case', async () => {
    // Hex letters, or the change of case would change nothing.
    const body = {
      ...draftBody,
      intent_id: '20000000-0000-4000-8000-00000000abcd',
    };
    const first = await http().post(drafts).query(school).send(body);
    const again = await http()
      .post(drafts)
      .query(school)
      .send({ ...body, intent_id: body.intent_id.toUpperCase() })
      .expect(201);
    expect(again.body).toEqual(first.body);
    expect(rows.drafts).toHaveLength(1);
  });

  it.each([
    ['post', drafts, draftBody],
    ['post', `${drafts}/${id(1)}/publication`, publicationBody],
    ['get', drafts, undefined],
    ['get', versions, undefined],
  ] as const)(
    '%s %s answers 404 for a school of another tenant and asks no approver',
    async (method, path, body) => {
      const call = http()[method](path).query({ schoolId: FOREIGN_SCHOOL });
      const response = await (body ? call.send(body) : call).expect(404);
      expect(response.body).toMatchObject({
        code: 'INDICATOR.DEFINITION.SCHOOL_NOT_FOUND',
      });
      expect(approvers.isNamedApprover).not.toHaveBeenCalled();
      expect(tx.participation_definition_drafts.create).not.toHaveBeenCalled();
      expect(
        tx.participation_definition_drafts.findMany,
      ).not.toHaveBeenCalled();
    },
  );

  it.each([
    [false, 'INDICATOR.DEFINITION.APPROVER_NOT_NAMED'],
    [true, 'INDICATOR.DEFINITION.APPROVER_REQUIRED'],
  ])(
    'tells a refused caller whether an approver is named (%s)',
    async (named, code) => {
      approvers.isNamedApprover.mockResolvedValue(false);
      directory.hasNamedApprover.mockResolvedValue(named);
      for (const call of [
        () => http().post(drafts).query(school).send(draftBody),
        () => http().get(drafts).query(school),
        () => http().get(versions).query(school),
      ]) {
        const response = await call().expect(403);
        expect(response.body).toMatchObject({ code });
      }
      expect(directory.hasNamedApprover).toHaveBeenCalledWith(
        SCHOOL,
        'analytics.participation_definition',
      );
      expect(tx.participation_definition_drafts.create).not.toHaveBeenCalled();
      expect(
        tx.participation_definition_drafts.findMany,
      ).not.toHaveBeenCalled();
      expect(
        tx.participation_indicator_definitions.findMany,
      ).not.toHaveBeenCalled();
    },
  );

  it.each([
    { tenant_id: TENANT },
    { approved_by: REVIEWER },
    { school_id: OTHER_SCHOOL },
    { intent_id: 'not-a-uuid' },
    { window_days: 0 },
    { window_days: 367 },
    { inputs: [] },
    { effective_from: 'tomorrow' },
    { reason: '' },
  ])('rejects the draft body %p before any lookup', async (change) => {
    await http()
      .post(drafts)
      .query(school)
      .send({ ...draftBody, ...change })
      .expect(400);
    expect(tx.schools.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a missing school selector and an oversized page', async () => {
    await http().get(drafts).expect(400);
    await http()
      .get(drafts)
      .query({ ...school, limit: 101 })
      .expect(400);
    await http()
      .get(versions)
      .query({ ...school, limit: 101 })
      .expect(400);
    expect(tx.schools.findFirst).not.toHaveBeenCalled();
  });

  it('pages drafts of one school only and follows the cursor', async () => {
    rows.drafts.push(draftRow(1), draftRow(2, OTHER_SCHOOL), draftRow(3));
    rows.drafts.push({ ...draftRow(4), tenant_id: id(1) });
    // Neither receipt is this school's, so draft 1 stays a draft.
    rows.receipts.push(
      { id: id(1), tenant_id: TENANT, organization_id: OTHER_SCHOOL },
      { id: id(1), tenant_id: id(1), organization_id: SCHOOL },
    );
    const first = await http()
      .get(drafts)
      .query({ ...school, limit: 1 })
      .expect(200);
    const page = first.body as {
      data: { draftId: string; status: string }[];
      meta: { hasMore: boolean; nextCursor: string };
    };
    expect(page.data).toMatchObject([{ draftId: id(1), status: 'DRAFT' }]);
    expect(page.meta.hasMore).toBe(true);
    const next = await http()
      .get(drafts)
      .query({ ...school, limit: 1, after: page.meta.nextCursor })
      .expect(200);
    expect(next.body).toMatchObject({
      data: [{ draftId: id(3) }],
      meta: { hasMore: false, nextCursor: null },
    });
  });

  it('lists approved versions of one school only', async () => {
    rows.definitions.push(
      versionRow(1),
      versionRow(2, { approved_by: null }),
      versionRow(3, { organization_id: OTHER_SCHOOL }),
      versionRow(4, { tenant_id: id(1) }),
    );
    const list = await http().get(versions).query(school).expect(200);
    const { data } = list.body as { data: { definitionId: string }[] };
    expect(data.map((row) => row.definitionId)).toEqual([id(1)]);
  });

  it.each([
    [drafts, 'drafts', { organization_id: OTHER_SCHOOL }],
    [drafts, 'drafts', { tenant_id: id(1) }],
    [versions, 'definitions', { organization_id: OTHER_SCHOOL }],
    [versions, 'definitions', { tenant_id: id(1) }],
  ] as const)(
    'refuses a cursor from outside the school on %s (%s %o)',
    async (path, key, outside) => {
      rows[key].push({
        ...(key === 'drafts' ? draftRow(2) : versionRow(2)),
        ...outside,
      });
      const after = Buffer.from(
        JSON.stringify({ version: 2, id: id(2) }),
      ).toString('base64url');
      await http()
        .get(path)
        .query({ ...school, after })
        .expect(400);
    },
  );

  it.each(['draft', 'publish', 'listDrafts', 'listVersions'] as const)(
    'refuses %s in a release runtime',
    (handler) => {
      const original = { ...process.env };
      process.env.NODE_ENV = 'production';
      process.env.VERCEL = '1';
      try {
        expect(() =>
          new ReleaseAdmissionGuard(new Reflector()).canActivate(
            new ExecutionContextHost(
              [],
              ParticipationDefinitionController,
              ParticipationDefinitionController.prototype[handler],
            ),
          ),
        ).toThrow(ServiceUnavailableException);
      } finally {
        process.env = original;
      }
    },
  );
});
