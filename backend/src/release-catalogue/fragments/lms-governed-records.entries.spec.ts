/**
 * J184, J185, J187: the governed LMS record routes are catalogued DISABLED, and
 * with admission granted here each family goes draft, publication by a second
 * named person, and read back over the real module's HTTP routes (feature 67 FR-013.a and
 * FR-013.b, feature 69 FR-002.a).
 */
import type {
  CanActivate,
  ExecutionContext,
  INestApplication,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../../approver-grants/approver-families';
import { world } from '../../approver-grants/approver-grants.spec-helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import type { ReleaseDisableStateService } from '../../common/release-disable-state.service';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import {
  GOVERNED,
  type GovernedFamily,
} from '../../lms/governed-records/lms-governed-records.contract';
import { LmsGovernedRecordsModule } from '../../lms/governed-records/lms-governed-records.module';
import {
  AUTHOR,
  CONTRIBUTION,
  CONTRIBUTION_2,
  DRAFTER,
  PLAN_KEY,
  PUBLISHER,
  SCHOOL,
  TENANT,
  governedWorld,
} from '../../lms/governed-records/lms-governed-records.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { ReleaseCatalogueGateService } from '../release-catalogue-gate.service';
import type { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { LMS_GOVERNED_RECORD_CATALOGUE_ENTRIES as ROWS } from './lms-governed-records.entries';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(),
}));
jest.setTimeout(120_000);

const ids = ROWS.map((row) => row.catalogue_operation_id);
const admitted = new Set(ids);

describe('the governed LMS record catalogue rows', () => {
  it('pass the validator and are the same in the catalogue the release reads', () => {
    expect(ROWS.flatMap(validateCatalogueEntry)).toEqual([]);
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((row) =>
        ids.includes(row.catalogue_operation_id),
      ),
    ).toEqual(ROWS);
    for (const row of ROWS)
      expect(
        RELEASE_CATALOGUE_ENTRIES.filter(
          (other) =>
            other.catalogue_operation_id === row.catalogue_operation_id ||
            other.binding === row.binding,
        ),
      ).toHaveLength(1);
  });

  it('are refused while no manifest admits them, and allowed once one does', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const { binding } of ROWS) {
      expect(
        decideCatalogueGate({ binding, index, admitted: new Set<string>() }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
      expect(decideCatalogueGate({ binding, index, admitted })).toMatchObject({
        allow: true,
      });
    }
  });
});

/** Stored records only: the school, its two staff, the publisher's three
 * nominations, and the two discussion posts the holds and plans name.
 */
function school() {
  const approvers = world();
  const records = governedWorld();
  approvers.db.organizations.rows.push({
    id: SCHOOL,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  for (const id of [DRAFTER, PUBLISHER]) {
    approvers.db.profiles.rows.push({
      id,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    approvers.db.user_roles.rows.push({
      id: `role-${id}`,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: id,
      role: 'teacher',
    });
  }
  for (const family of Object.values(GOVERNED))
    approvers.nominated({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: PUBLISHER,
      operations: [approverOperation(family.approver)],
      effective_to: null,
    });
  const posts = [CONTRIBUTION, CONTRIBUTION_2].map((id) => ({
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    forum_id: 'forum-1',
    topic_id: id,
    parent_post_id: null,
    author_id: AUTHOR,
    class_id: 'class-1',
    is_locked: false,
    created_at: new Date(0),
  }));
  /** The real discussion adapter reads posts with a tagged-template query. */
  const queryRaw = (
    query: { text: string; values: unknown[] } | readonly string[],
    ...values: unknown[]
  ) => {
    // A query object is the database clock read; the rest are tagged templates.
    if ('text' in query) return approvers.db.$queryRaw(query);
    if (!query.join('?').includes('FROM forum_posts p'))
      return Promise.resolve([]);
    const [id, tenant] = values;
    const schools = values.at(-1);
    return Promise.resolve(
      posts.filter(
        (row) =>
          row.id === id &&
          row.tenant_id === tenant &&
          Array.isArray(schools) &&
          schools.includes(row.organization_id),
      ),
    );
  };
  const client: Record<string, unknown> = {
    ...approvers.db,
    ...records.tables,
    organizations: approvers.db.organizations,
    profiles: approvers.db.profiles,
    user_roles: approvers.db.user_roles,
    $queryRaw: queryRaw,
  };
  client.$transaction = (work: (tx: unknown) => unknown) => work(client);
  return { records, approvers, prisma: asPrisma(client) };
}

/** Authentication only: it says who is signed in and admits nothing. */
const signedIn: CanActivate = {
  canActivate(context: ExecutionContext) {
    const req = context
      .switchToHttp()
      .getRequest<{ headers: Record<string, string>; user?: unknown }>();
    req.user = { sub: req.headers['x-person'], tenant_id: TENANT };
    return true;
  },
};

describe('the governed LMS record routes, admitted by stored records', () => {
  let app: INestApplication;
  let data: ReturnType<typeof school>;
  const previous = process.env.NODE_ENV;

  beforeEach(async () => {
    jest.mocked(writeAuditWithFact).mockReset();
    data = school();
    // The real module: its own authority, approver check and discussion
    // adapter. Only the database is a double.
    const module = await Test.createTestingModule({
      imports: [LmsGovernedRecordsModule],
    })
      .overrideProvider(PrismaService)
      .useValue(data.prisma)
      .overrideGuard(SupabaseGuard)
      .useValue(signedIn)
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    app.useGlobalGuards(
      new ReleaseOperationGuard(
        new Reflector(),
        {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        } as ReleaseDisableStateService,
        new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {
          admittedOperationIds: () => Promise.resolve(admitted),
        } as ReleaseCatalogueAdmissionService),
      ),
    );
    process.env.NODE_ENV = 'production';
    await app.init();
  });
  afterEach(async () => {
    process.env.NODE_ENV = previous;
    await app.close();
  });

  const base = {
    schoolId: SCHOOL,
    intentId: 'draft-1',
    baseVersion: 0,
    reason: 'School review',
    evidenceRef: 'evidence-1',
  };

  /** Draft by one person, publication by the named other, then read back. */
  async function journey(family: GovernedFamily, body: object) {
    const url = `/api/v1/lms/governed/${family}`;
    const draft = await request(app.getHttpServer())
      .post(`${url}/drafts`)
      .set('x-person', DRAFTER)
      .send({ ...base, ...body })
      .expect(201);
    const publication = await request(app.getHttpServer())
      .post(`${url}/drafts/${draft.body.id}/publication`)
      .set('x-person', PUBLISHER)
      .send({ schoolId: SCHOOL, intentId: 'publish-1' })
      .expect(201);
    const current = await request(app.getHttpServer())
      .get(`${url}/chains/${publication.body.chainId}/current`)
      .query({ schoolId: SCHOOL })
      .set('x-person', PUBLISHER)
      .expect(200);
    expect(current.body).toMatchObject({
      chainId: publication.body.chainId,
      version: 1,
    });
    return current.body as { chainId: string };
  }

  it('refuses the publication once the stored nomination is gone', async () => {
    const url = '/api/v1/lms/governed/discussion-holds';
    const draft = await request(app.getHttpServer())
      .post(`${url}/drafts`)
      .set('x-person', DRAFTER)
      .send({
        ...base,
        action: 'place',
        contributionId: CONTRIBUTION,
        holdRef: 'case-1',
      })
      .expect(201);
    data.approvers.db.access_grants.rows.splice(0);
    await request(app.getHttpServer())
      .post(`${url}/drafts/${draft.body.id}/publication`)
      .set('x-person', PUBLISHER)
      .send({ schoolId: SCHOOL, intentId: 'publish-1' })
      .expect(403);
    expect(data.records.tables.lms_discussion_holds.rows).toHaveLength(0);
  });

  it('J184: a discussion hold is drafted, published and read back', async () => {
    const current = await journey('discussion-holds', {
      action: 'place',
      contributionId: CONTRIBUTION,
      holdRef: 'case-1',
    });
    expect(current.chainId).toBe(CONTRIBUTION);
    expect(data.records.tables.lms_discussion_holds.rows).toMatchObject([
      { hold_ref: 'case-1', created_by: PUBLISHER, released_at: null },
    ]);
  });

  it('J185: a retention plan and its items are drafted, published and read back', async () => {
    const current = await journey('discussion-retention', {
      action: 'approve',
      planKey: PLAN_KEY,
      policyRef: 'policy-v1',
      items: [
        { kind: 'contribution', contributionId: CONTRIBUTION },
        { kind: 'safeguarding_evidence', contributionId: CONTRIBUTION_2 },
      ],
    });
    expect(current.chainId).toBe(PLAN_KEY);
    expect(
      data.records.tables.lms_discussion_retention_plan_items.rows,
    ).toHaveLength(2);
  });

  it('J187: an offline quiz proof receipt is drafted, published and read back', async () => {
    const current = await journey('offline-quiz-proofs', {
      action: 'record',
      profileId: 'profile-1',
      proofKind: 'anti_replay',
      receiptRef: 'receipt-1',
    });
    expect(current.chainId).toBe('profile-1:anti_replay');
    expect(data.records.tables.lms_offline_quiz_proofs.rows).toHaveLength(1);
  });
});
