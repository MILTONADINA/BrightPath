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
  projectionFixtures,
  requestFor,
  reviewed,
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
  const body = JSON.parse(JSON.stringify(draft));
  const prior = jest.fn().mockReturnValue([]);
  const rows = jest.fn().mockReturnValue([{ body }]);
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
    if (sql.text.includes('SELECT body =')) return Promise.resolve(prior());
    if (sql.text.includes('SELECT body FROM')) return Promise.resolve(rows());
    if (
      sql.text.includes(
        'INSERT INTO public.governed_catalogue_source_decisions',
      )
    )
      return Promise.resolve([result]);
    return Promise.resolve(decision());
  });
  const execute = jest.fn().mockResolvedValue(1);
  const tx: PublicationTx = { $queryRaw: query, $executeRaw: execute };
  const review = {
    isPlatformReviewer: jest.fn().mockResolvedValue(true),
    isSchoolPublicationApprover: jest.fn().mockResolvedValue(true),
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
  return {
    s,
    draft,
    body,
    prior,
    rows,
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
      f.review.isSchoolPublicationApprover.mockResolvedValue(false);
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
      expect(f.execute.mock.calls[1][0].text).toContain(
        'INSERT INTO public.governed_catalogue_sources',
      );
      expect(f.execute.mock.calls[1][0].values).toContain(
        JSON.stringify(f.draft),
      );
      await expect(f.decide()).resolves.toEqual(f.result);
      f.decision.mockReturnValue([f.result]);
      await expect(f.load()).resolves.toEqual({ ...f.s, reviewedAt: NOW });
      const locks = f.execute.mock.calls.filter(([sql]) =>
        sql.text.includes('pg_advisory_xact_lock'),
      );
      expect(locks).toHaveLength(3);
      expect(locks[0][0].values).toEqual(locks[1][0].values);
      expect(locks[1][0].values).toEqual(locks[2][0].values);
      if ('scope' in p)
        expect(f.review.isSchoolPublicationApprover).toHaveBeenCalled();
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
    school.review.isSchoolPublicationApprover.mockResolvedValue(false);
    await expect(school.stage()).rejects.toEqual(
      coded('CATALOGUE_NAMED_APPROVER_REQUIRED'),
    );
    f.prior.mockReturnValue([{ matches: true }]);
    await expect(f.stage()).resolves.toMatchObject({ state: 'draft' });
    f.prior.mockReturnValue([{ matches: false }]);
    await expect(f.stage()).rejects.toEqual(
      coded('CATALOGUE_SOURCE_VERSION_CONFLICT'),
    );
  });
  it('never returns an absent, draft-only or revoked source as current authority', async () => {
    const f = setup();
    f.rows.mockReturnValueOnce([]);
    await expect(f.load()).resolves.toBeNull();
    await expect(f.load()).resolves.toBeNull();
    f.decision.mockReturnValue([{ ...f.result, decision: 'revoked' }]);
    await expect(f.load()).resolves.toBeNull();
  });
  it('requires a source, a separate current reviewer and nonempty decision provenance', async () => {
    const f = setup();
    await expect(f.decide({ ...f.request, reviewRef: '' })).rejects.toEqual(
      coded('CATALOGUE_PUBLICATION_INVALID'),
    );
    f.rows.mockReturnValueOnce([]);
    await expect(f.decide()).rejects.toEqual(
      coded('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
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
    'predicates every $family source and decision read by the session scope',
    async (p) => {
      const f = setup(p);
      await f.stage();
      await f.decide();
      f.decision.mockReturnValue([f.result]);
      await f.load();
      const reads = f.query.mock.calls
        .map(([sql]) => sql)
        .filter((sql) => /^\s*SELECT/.test(sql.text));
      const scopeKey = 'scope' in p ? `${TENANT}:${SCHOOL}` : 'platform';
      const sourceBody = reads.filter((sql) =>
        sql.text.includes('SELECT body FROM'),
      );
      expect(sourceBody).toHaveLength(2); // decide and load
      for (const sql of sourceBody)
        if ('scope' in p) {
          expect(sql.text).toContain('tenant_id = $');
          expect(sql.values).toContain(TENANT);
        } else expect(sql.text).toContain("scope_key = 'platform'");
      const rest = reads.filter((sql) => !sourceBody.includes(sql));
      expect(rest).toHaveLength(3); // stage replay and both decision reads
      for (const sql of rest) {
        expect(sql.text).toContain('scope_key = $');
        expect(sql.values).toContain(scopeKey);
      }
    },
  );
  it('refuses a source key already held in another scope without reading it', async () => {
    const f = setup();
    f.execute.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    await expect(f.stage()).rejects.toEqual(
      coded('CATALOGUE_SOURCE_VERSION_CONFLICT'),
    );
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
    f.rows.mockReturnValue([{ body: JSON.parse(JSON.stringify(current)) }]);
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
