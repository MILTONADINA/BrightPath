import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CataloguePublicationService } from './catalogue-publication.service';
import {
  DatabasePublicationSource,
  stageCatalogueSource,
  decideCatalogueSource,
  type CatalogueSourceDraft,
  type SourceDecision,
} from './catalogue-publication-source.helper';
import {
  PUBLICATION_REVIEW_PORT,
  type CatalogueProjection,
  type PublicationTx,
  type ScopedPublicationRequest,
} from './catalogue-publication.types';
import {
  AUTHOR,
  NOW,
  REVIEWER,
  SCHOOL,
  TENANT,
  bound,
  insertedRow,
  matching,
  projectionFixtures,
  requestFor,
  reviewed,
  type FakeRow,
} from './catalogue-publication.spec-helper';

function setup(p: CatalogueProjection = projectionFixtures()[2]) {
  const s = reviewed(p);
  const {
    reviewerId: _reviewer,
    reviewedAt: _at,
    reviewRef: _ref,
    state: _state,
    ...draft
  } = s;
  const stored: FakeRow[] = [];
  const decision = jest.fn().mockReturnValue([]);
  const result = {
    decision_version: 1,
    decision: 'reviewed',
    actor_id: REVIEWER,
    review_ref: 'test-review-1',
    reason: 'Reviewed source',
    decided_at: NOW,
  };
  const query = jest.fn((sql: Prisma.Sql) => {
    if (/^\s*INSERT INTO [\w.]*source_decisions/.test(sql.text))
      return Promise.resolve([result]);
    if (sql.text.includes('source_decisions'))
      return Promise.resolve(decision());
    return Promise.resolve(matching(stored, sql));
  });
  const execute = jest.fn((sql: Prisma.Sql) => {
    if (!sql.text.includes('INSERT INTO')) return Promise.resolve(1);
    const [, row] = insertedRow(sql);
    stored.push(row);
    return Promise.resolve(1);
  });
  const tx: PublicationTx = { $queryRaw: query, $executeRaw: execute };
  const review = {
    isPlatformReviewer: jest.fn().mockResolvedValue(true),
    isInstitutionReviewer: jest.fn().mockResolvedValue(true),
  };
  const request: SourceDecision & ScopedPublicationRequest = {
    ...requestFor(s),
    actorId: REVIEWER,
    decision: 'reviewed',
    reviewRef: result.review_ref,
    reason: result.reason,
  };
  const stage = () => stageCatalogueSource(tx, AUTHOR, draft, review);
  const decide = (r = request) => decideCatalogueSource(tx, r, review, NOW);
  const load = () => new DatabasePublicationSource().load(tx, requestFor(s));
  const writes = () =>
    execute.mock.calls
      .map(([sql]) => sql)
      .filter((sql) => sql.text.includes('INSERT INTO'));
  return {
    s,
    draft,
    stored,
    writes,
    decision,
    result,
    query,
    execute,
    tx,
    review,
    request,
    stage,
    decide,
    load,
  };
}
const coded = (code: string) =>
  expect.objectContaining({
    response: expect.objectContaining({
      code,
      action:
        code === 'CATALOGUE_NAMED_APPROVER_REQUIRED'
          ? 'invite_named_approver'
          : null,
    }),
  });
describe('persisted authoritative catalogue sources', () => {
  it.each(projectionFixtures().slice(2))(
    'denies source staging for $family without named authority',
    async (p) => {
      const f = setup(p);
      f.review.isPlatformReviewer.mockResolvedValue(false);
      f.review.isInstitutionReviewer.mockResolvedValue(false);
      await expect(f.stage()).rejects.toEqual(
        coded(
          'scope' in p
            ? 'CATALOGUE_NAMED_APPROVER_REQUIRED'
            : 'CATALOGUE_REVIEWER_REQUIRED',
        ),
      );
      // Only the source lock, taken before authority is read: no read, no write.
      expect(f.execute.mock.calls.map(([sql]) => sql.text)).toEqual([
        expect.stringContaining('pg_advisory_xact_lock'),
      ]);
      expect(f.query).not.toHaveBeenCalled();
    },
  );
  it.each(projectionFixtures().slice(2))(
    'stages an immutable $family source, separately reviews it and resolves exact evidence',
    async (p) => {
      const f = setup(p);
      await expect(f.stage()).resolves.toEqual({
        state: 'draft',
        sourceRef: f.draft.sourceRef,
        sourceVersion: 1,
      });
      const [table, row] = insertedRow(f.writes()[0]);
      expect(table).toBe(
        'scope' in p
          ? 'governed_school_catalogue_sources'
          : 'governed_catalogue_sources',
      );
      expect(row).not.toHaveProperty('body');
      expect(row).not.toHaveProperty('scope_key');
      expect(row.tenant_id).toBe('scope' in p ? TENANT : undefined);
      expect(row.organization_id).toBe('scope' in p ? SCHOOL : undefined);
      expect(row.catalogue_key).toBe(f.s.catalogueKey);
      // Staging the same draft again reads the typed columns back as a replay.
      await expect(f.stage()).resolves.toMatchObject({ state: 'draft' });
      expect(f.writes()).toHaveLength(1);
      await expect(f.decide()).resolves.toEqual(f.result);
      f.decision.mockReturnValue([f.result]);
      await expect(f.load()).resolves.toEqual({ ...f.s, reviewedAt: NOW });
      const locks = f.execute.mock.calls.filter(([sql]) =>
        sql.text.includes('pg_advisory_xact_lock'),
      );
      expect(locks).toHaveLength(4);
      for (const [sql] of locks) expect(sql.values).toEqual(locks[0][0].values);
      if ('scope' in p) {
        expect(String(locks[0][0].values[0])).toContain(TENANT);
        expect(String(locks[0][0].values[0])).toContain(SCHOOL);
      }
      if ('scope' in p) expect(f.review.isInstitutionReviewer).toHaveBeenCalled();
      else expect(f.review.isPlatformReviewer).toHaveBeenCalled();
    },
  );
  it.each(projectionFixtures().slice(0, 2))(
    'cannot manufacture commercial terms for $family through reviewed import',
    async (p) => {
      const f = setup(p);
      await expect(f.stage()).rejects.toEqual(
        coded('CATALOGUE_PRICE_LIST_SOURCE_REQUIRED'),
      );
      await expect(f.decide()).rejects.toEqual(
        coded('CATALOGUE_PRICE_LIST_SOURCE_REQUIRED'),
      );
      await expect(f.load()).resolves.toBeNull();
      expect(f.execute).not.toHaveBeenCalled();
    },
  );
  it('rejects stage source substitution, malformed projection, missing grants and changed-version retries', async () => {
    const f = setup();
    await expect(
      stageCatalogueSource(f.tx, REVIEWER, f.draft, f.review),
    ).rejects.toEqual(coded('CATALOGUE_SOURCE_BINDING_MISMATCH'));
    f.draft.catalogueKey = 'wrong';
    await expect(f.stage()).rejects.toEqual(
      coded('CATALOGUE_SOURCE_BINDING_MISMATCH'),
    );
    f.draft.catalogueKey = f.s.catalogueKey;
    f.review.isPlatformReviewer.mockResolvedValueOnce(false);
    await expect(f.stage()).rejects.toEqual(
      coded('CATALOGUE_REVIEWER_REQUIRED'),
    );
    const school = setup(projectionFixtures()[3]);
    school.review.isInstitutionReviewer.mockResolvedValue(false);
    await expect(school.stage()).rejects.toEqual(
      coded('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    await f.stage();
    await expect(f.stage()).resolves.toMatchObject({ state: 'draft' });
    f.stored[0].payload_max_bytes = 9;
    await expect(f.stage()).rejects.toEqual(
      coded('CATALOGUE_SOURCE_VERSION_CONFLICT'),
    );
  });
  it('never returns an absent, draft-only or revoked source as current authority', async () => {
    const f = setup();
    await expect(f.load()).resolves.toBeNull();
    await f.stage();
    await expect(f.load()).resolves.toBeNull();
    f.decision.mockReturnValue([{ ...f.result, decision: 'revoked' }]);
    await expect(f.load()).resolves.toBeNull();
  });
  it('requires a source, a separate current reviewer and nonempty decision provenance', async () => {
    const f = setup();
    await expect(f.decide({ ...f.request, reviewRef: '' })).rejects.toEqual(
      coded('CATALOGUE_PUBLICATION_INVALID'),
    );
    await expect(f.decide()).rejects.toEqual(
      coded('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    await f.stage();
    await expect(f.decide({ ...f.request, actorId: AUTHOR })).rejects.toEqual(
      coded('CATALOGUE_SEPARATION_REQUIRED'),
    );
    f.decision.mockReturnValue([f.result]);
    await expect(
      f.decide({ ...f.request, actorId: AUTHOR, decision: 'revoked' }),
    ).rejects.toEqual(coded('CATALOGUE_SEPARATION_REQUIRED'));
    f.review.isPlatformReviewer.mockResolvedValueOnce(false);
    await expect(f.decide()).rejects.toEqual(
      coded('CATALOGUE_REVIEWER_REQUIRED'),
    );
  });
  it('replays the same review; revocation appends, and a revoked version cannot be re-approved', async () => {
    const f = setup();
    await f.stage();
    f.decision.mockReturnValue([f.result]);
    await expect(f.decide()).resolves.toEqual(f.result);
    expect(
      f.query.mock.calls.some(([sql]) => sql.text.includes('INSERT')),
    ).toBe(false);
    await expect(
      f.decide({ ...f.request, reviewRef: 'different-review' }),
    ).rejects.toEqual(coded('CATALOGUE_SOURCE_DECISION_CONFLICT'));
    await expect(
      f.decide({ ...f.request, decision: 'revoked' }),
    ).resolves.toEqual(f.result);
    const insert = f.query.mock.calls.find(([sql]) =>
      sql.text.includes('INSERT'),
    )?.[0];
    expect(insert?.values).toContain(2);
    expect(insert?.values).toContain('revoked');
    f.decision.mockReturnValue([{ ...f.result, decision: 'revoked' }]);
    await expect(f.decide()).rejects.toEqual(
      coded('CATALOGUE_SOURCE_DECISION_CONFLICT'),
    );
    f.decision.mockReturnValue([]);
    await expect(
      f.decide({ ...f.request, decision: 'revoked' }),
    ).rejects.toEqual(coded('CATALOGUE_SOURCE_DECISION_CONFLICT'));
  });
  it.each([projectionFixtures()[6], projectionFixtures()[2]])(
    'predicates every $family source and decision statement by its own table and scope',
    async (p) => {
      const f = setup(p);
      await f.stage();
      await f.decide();
      f.decision.mockReturnValue([f.result]);
      await f.load();
      const statements = [
        ...f.query.mock.calls.map(([sql]) => sql),
        ...f.writes(),
      ];
      const school = 'scope' in p;
      for (const sql of statements) {
        expect(sql.text).not.toContain('scope_key');
        expect(sql.text).not.toContain('body');
        expect(sql.text).toContain(
          school ? 'public.governed_school_' : 'public.governed_catalogue_',
        );
        if (/^\s*SELECT/.test(sql.text)) {
          expect(bound(sql, 'tenant_id')).toBe(school ? TENANT : undefined);
          expect(bound(sql, 'organization_id')).toBe(
            school ? SCHOOL : undefined,
          );
        } else {
          expect(sql.text.includes('tenant_id')).toBe(school);
          expect(sql.text.includes('organization_id')).toBe(school);
        }
      }
    },
  );
  it('refuses a school family that names no school before any read', async () => {
    const f = setup(projectionFixtures()[6]);
    const { organizationId: _school, ...unnamed } = f.request;
    await expect(f.decide(unnamed)).rejects.toEqual(
      coded('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    await expect(
      new DatabasePublicationSource().load(f.tx, {
        ...unnamed,
        actorId: AUTHOR,
      }),
    ).resolves.toBeNull();
    expect(f.query).not.toHaveBeenCalled();
  });
  it('proves the named school for the caller before reading a school source', async () => {
    const f = setup(projectionFixtures()[6]);
    f.review.isInstitutionReviewer.mockResolvedValue(false);
    await expect(f.decide()).rejects.toEqual(
      coded('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    expect(f.review.isInstitutionReviewer).toHaveBeenCalledWith(
      f.tx,
      SCHOOL,
      'identifier_mappings',
      REVIEWER,
    );
    expect(f.query).not.toHaveBeenCalled();
  });
  it('refuses an uppercase record id, which the stored columns would rewrite', async () => {
    const found = projectionFixtures()[5];
    if (found.family !== 'exchange_schema_versions') throw new Error('family');
    const f = setup({
      ...found,
      connectionPublicationId: 'ABCDEF00-0000-4000-8000-000000000005',
    });
    await expect(f.stage()).rejects.toEqual(
      coded('CATALOGUE_PUBLICATION_INVALID'),
    );
    expect(f.execute).not.toHaveBeenCalled();
  });
  it('refuses a support session on a platform family before any grant read', async () => {
    const f = setup();
    const module = await Test.createTestingModule({
      providers: [
        CataloguePublicationService,
        { provide: PrismaService, useValue: { $transaction: jest.fn() } },
        { provide: PUBLICATION_REVIEW_PORT, useValue: f.review },
      ],
    }).compile();
    for (const flag of [
      { actorSub: REVIEWER },
      { impersonationSessionId: 'support-session' },
    ]) {
      const context = ContextIdFactory.create();
      module.registerRequestByContextId(
        { user: { sub: AUTHOR, ...flag } },
        context,
      );
      const service = await module.resolve(
        CataloguePublicationService,
        context,
      );
      await expect(service.stageSource(AUTHOR, f.draft)).rejects.toEqual(
        coded('CATALOGUE_REVIEWER_REQUIRED'),
      );
      await expect(
        service.decideSource({ ...f.request, actorId: AUTHOR }),
      ).rejects.toEqual(coded('CATALOGUE_REVIEWER_REQUIRED'));
      await expect(
        service.publish({ ...requestFor(f.s), actorId: AUTHOR }),
      ).rejects.toEqual(coded('CATALOGUE_REVIEWER_REQUIRED'));
    }
    expect(f.review.isPlatformReviewer).not.toHaveBeenCalled();
    await module.close();
  });
  it('the Nest source commands use the same transaction and configured review authority', async () => {
    const f = setup();
    const transaction = jest.fn(
      (work: (tx: PublicationTx) => Promise<unknown>) => work(f.tx),
    );
    const module = await Test.createTestingModule({
      providers: [
        CataloguePublicationService,
        { provide: PrismaService, useValue: { $transaction: transaction } },
        { provide: PUBLICATION_REVIEW_PORT, useValue: f.review },
      ],
    }).compile();
    const signedIn = (sub: string) => {
      const context = ContextIdFactory.create();
      module.registerRequestByContextId({ user: { sub } }, context);
      return module.resolve(CataloguePublicationService, context);
    };
    const current: CatalogueSourceDraft = {
      ...f.draft,
      effectiveFrom: new Date('2000-01-01'),
      effectiveTo: new Date('2100-01-01'),
    };
    const author = await signedIn(AUTHOR);
    await expect(author.stageSource(AUTHOR, current)).resolves.toMatchObject({
      state: 'draft',
    });
    const reviewer = await signedIn(REVIEWER);
    await expect(reviewer.decideSource(f.request)).resolves.toEqual(f.result);
    expect(transaction).toHaveBeenCalledTimes(2);
    await module.close();
  });
});
