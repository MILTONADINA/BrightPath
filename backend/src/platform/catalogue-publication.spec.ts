import { ContextIdFactory } from '@nestjs/core';
import { Test, type TestingModule } from '@nestjs/testing';
import { HttpException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { canonicalDigest } from '../common/page-consistency.helper';
import { PrismaService } from '../prisma/prisma.service';
import { CataloguePublicationService } from './catalogue-publication.service';
import { publishCatalogueVersion } from './catalogue-publication.helper';
import { PriceListPublicationSource } from './catalogue-price-list-source.helper';
import { validatePublication } from './catalogue-publication-validation.helper';
import {
  NoPublicationReview,
  NoPublicationSource,
  PUBLICATION_REVIEW_PORT,
  PUBLICATION_SOURCE_PORT,
  type CatalogueProjection,
  type PublicationReceipt,
  type PublicationTx,
} from './catalogue-publication.types';
import {
  AUTHOR,
  CONNECTION_PUBLICATION,
  NOW,
  REVIEWER,
  SCHOOL,
  TENANT,
  bound,
  projectionFixtures,
  requestFor,
  reviewed,
} from './catalogue-publication.spec-helper';

function fixture(p: CatalogueProjection = projectionFixtures()[0]) {
  const s = reviewed(p);
  const receipt: PublicationReceipt = {
    id: CONNECTION_PUBLICATION,
    family: p.family,
    catalogue_key: s.catalogueKey,
    publication_version: 1,
    source_ref: s.sourceRef,
    source_version: 1,
    target_ref: 'test-target',
  };
  const replay = jest.fn().mockReturnValue([]);
  const prior = jest.fn().mockReturnValue([]);
  const present = jest.fn().mockReturnValue([{ present: false }]);
  const connection = jest
    .fn()
    .mockReturnValue([{ id: CONNECTION_PUBLICATION }]);
  const query = jest.fn((sql: Prisma.Sql) => {
    if (sql.text.includes(' AS matches')) return Promise.resolve(replay());
    if (sql.text.includes('ORDER BY publication_version'))
      return Promise.resolve(prior());
    if (sql.text.includes('SELECT EXISTS')) return Promise.resolve(present());
    if (sql.text.includes("family = 'exchange_connections'"))
      return Promise.resolve(connection());
    return Promise.resolve([receipt]);
  });
  const execute = jest.fn().mockResolvedValue(1);
  const tx: PublicationTx = { $queryRaw: query, $executeRaw: execute };
  const load = jest.fn().mockResolvedValue(s);
  const isPlatformReviewer = jest.fn().mockResolvedValue(true);
  const isInstitutionReviewer = jest.fn().mockResolvedValue(true);
  const source = { load };
  const review = { isPlatformReviewer, isInstitutionReviewer };
  const publish = () =>
    publishCatalogueVersion(tx, requestFor(s), source, review, NOW);
  return {
    s,
    receipt,
    replay,
    prior,
    present,
    connection,
    query,
    execute,
    tx,
    load,
    source,
    review,
    publish,
  };
}

const hasCode = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });
/** The service as the signed-in author's own request would receive it. */
function authorService(module: TestingModule) {
  const context = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { sub: AUTHOR } }, context);
  return module.resolve(CataloguePublicationService, context);
}
describe('governed catalogue publication mechanism', () => {
  it.each(projectionFixtures())(
    'publishes the exact reviewed $family projection with independent review and provenance',
    async (p) => {
      const f = fixture(p);
      await expect(f.publish()).resolves.toEqual(f.receipt);
      expect(f.load).toHaveBeenCalledWith(f.tx, requestFor(f.s));
      const inserts = f.execute.mock.calls
        .map(([sql]) => sql)
        .filter((sql) => sql.text.includes('INSERT INTO'));
      expect(inserts.length).toBe(p.family === 'plan_entitlements' ? 2 : 1);
      expect(
        inserts.every((sql) => sql.text.includes(`public.${p.family}`)),
      ).toBe(true);
      const journal = f.query.mock.calls.find(([sql]) =>
        /INSERT INTO public\.governed_(school_)?catalogue_publications/.test(
          sql.text,
        ),
      )?.[0];
      expect(journal?.values).toContain(
        canonicalDigest(JSON.parse(JSON.stringify(f.s))),
      );
      expect(journal?.text).toContain(
        'scope' in p
          ? 'public.governed_school_catalogue_publications'
          : 'public.governed_catalogue_publications',
      );
      expect(journal?.values).toContain(f.s.reviewRef);
      expect(journal?.values).toContain(f.s.reason);
      expect(journal?.values).toContain(f.s.provenanceRef);
      if ('scope' in p) {
        expect(f.review.isInstitutionReviewer).toHaveBeenCalledWith(
          f.tx,
          SCHOOL,
          p.family,
          REVIEWER,
        );
        expect(journal?.values).toContain(TENANT);
        expect(journal?.values).toContain(SCHOOL);
        expect(f.review.isPlatformReviewer).not.toHaveBeenCalled();
      } else {
        expect(f.review.isPlatformReviewer).toHaveBeenCalledWith(
          f.tx,
          p.family,
          REVIEWER,
          f.s.reviewRef,
        );
        expect(f.review.isInstitutionReviewer).not.toHaveBeenCalled();
      }
      if (p.family === 'provider_operation_contracts')
        expect(inserts[0].text).toContain('false)');
      if (p.family === 'exchange_schema_versions')
        expect(inserts[0].text).toContain("'draft'");
      if (p.family === 'exchange_connections')
        expect(inserts[0].values).not.toContain('admitted');
      expect(inserts.some((sql) => /\b(UPDATE|DELETE)\b/.test(sql.text))).toBe(
        false,
      );
    },
  );

  it.each(projectionFixtures())(
    'denies $family without its independent reviewer before any write',
    async (p) => {
      const f = fixture(p);
      f.review.isInstitutionReviewer.mockResolvedValue(false);
      f.review.isPlatformReviewer.mockResolvedValue(false);
      await expect(f.publish()).rejects.toEqual(
        hasCode(
          'scope' in p
            ? 'CATALOGUE_NAMED_APPROVER_REQUIRED'
            : 'CATALOGUE_REVIEWER_REQUIRED',
        ),
      );
      // A school family takes its source lock, then asks for the caller's
      // grant at the named school; nothing is read or written.
      expect(f.execute.mock.calls.map(([sql]) => sql.text)).toEqual(
        'scope' in p ? [expect.stringContaining('pg_advisory_xact_lock')] : [],
      );
      if ('scope' in p) expect(f.load).not.toHaveBeenCalled();
      expect(f.query).not.toHaveBeenCalled();
    },
  );

  it('refuses absence, revocation, unknown and out-of-window source evidence', async () => {
    const f = fixture();
    f.load.mockResolvedValueOnce(null);
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    for (const state of ['revoked', 'unknown'] as const) {
      f.s.state = state;
      await expect(f.publish()).rejects.toEqual(
        hasCode('CATALOGUE_SOURCE_UNAVAILABLE'),
      );
    }
    f.s.state = 'reviewed';
    f.s.effectiveTo = NOW;
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    f.s.effectiveTo = new Date('2027-01-01');
    f.s.reviewedAt = new Date('2027-01-01');
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    f.s.reviewedAt = new Date('2026-12-01');
    f.s.effectiveFrom = new Date('2027-01-01');
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    expect(f.execute).not.toHaveBeenCalled();
  });

  it('refuses source substitution, self review, caller substitution and invalid request before writes', async () => {
    const f = fixture();
    await expect(
      publishCatalogueVersion(
        f.tx,
        { ...requestFor(f.s), sourceVersion: 2 },
        f.source,
        f.review,
        NOW,
      ),
    ).rejects.toEqual(hasCode('CATALOGUE_SOURCE_BINDING_MISMATCH'));
    await expect(
      publishCatalogueVersion(
        f.tx,
        { ...requestFor(f.s), actorId: REVIEWER },
        f.source,
        f.review,
        NOW,
      ),
    ).rejects.toEqual(hasCode('CATALOGUE_SEPARATION_REQUIRED'));
    await expect(
      publishCatalogueVersion(
        f.tx,
        { ...requestFor(f.s), sourceVersion: 0 },
        f.source,
        f.review,
        NOW,
      ),
    ).rejects.toEqual(hasCode('CATALOGUE_PUBLICATION_INVALID'));
    f.s.reviewerId = AUTHOR;
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_SEPARATION_REQUIRED'),
    );
    expect(f.execute).not.toHaveBeenCalled();
  });

  it('answers a source scoped to another tenant as a missing one, whatever the source port returns', async () => {
    const f = fixture(projectionFixtures()[6]);
    await expect(
      publishCatalogueVersion(
        f.tx,
        { ...requestFor(f.s), tenantId: REVIEWER },
        f.source,
        f.review,
        NOW,
      ),
    ).rejects.toEqual(hasCode('CATALOGUE_SOURCE_UNAVAILABLE'));
    // Only the caller's own grant was asked; the source's people were not.
    expect(f.review.isInstitutionReviewer.mock.calls).toEqual([
      [f.tx, SCHOOL, 'identifier_mappings', AUTHOR],
    ]);
    expect(f.query).not.toHaveBeenCalled();
    expect(f.execute).toHaveBeenCalledTimes(1); // source lock only
  });
  it('answers a source scoped to a sibling school as a missing one', async () => {
    const f = fixture(projectionFixtures()[6]);
    await expect(
      publishCatalogueVersion(
        f.tx,
        { ...requestFor(f.s), organizationId: REVIEWER },
        f.source,
        f.review,
        NOW,
      ),
    ).rejects.toEqual(hasCode('CATALOGUE_SOURCE_UNAVAILABLE'));
    expect(f.query).not.toHaveBeenCalled();
  });

  it.each([projectionFixtures()[6], projectionFixtures()[2]])(
    'reads the $family replay and version chain only in its own scope',
    async (p) => {
      const f = fixture(p);
      await f.publish();
      for (const marker of [' AS matches', 'ORDER BY publication_version']) {
        const read = f.query.mock.calls
          .map(([sql]) => sql)
          .find((sql) => sql.text.includes(marker));
        if (!read) throw new Error(`no read for ${marker}`);
        expect(read.text).not.toContain('scope_key');
        expect(bound(read, 'tenant_id')).toBe(
          'scope' in p ? TENANT : undefined,
        );
        expect(bound(read, 'organization_id')).toBe(
          'scope' in p ? SCHOOL : undefined,
        );
      }
    },
  );

  it('returns the retained result after a lost response and refuses a substituted source version', async () => {
    const f = fixture();
    f.replay.mockReturnValue([{ ...f.receipt, matches: true }]);
    await expect(f.publish()).resolves.toEqual(f.receipt);
    expect(f.execute).toHaveBeenCalledTimes(1); // lock only
    f.replay.mockReturnValue([{ ...f.receipt, matches: false }]);
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_SOURCE_VERSION_CONFLICT'),
    );
  });

  it('appends a linked next version, refuses a stale or unlinked correction and leaves the predecessor untouched', async () => {
    const f = fixture(projectionFixtures()[2]);
    f.prior.mockReturnValue([
      { id: CONNECTION_PUBLICATION, publication_version: 1 },
    ]);
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_PUBLICATION_STALE'),
    );
    f.s.publicationVersion = 2;
    if (f.s.projection.family !== 'provider_operation_contracts')
      throw new Error('fixture family');
    f.s.projection.contractVersion = 2;
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_PUBLICATION_STALE'),
    );
    f.s.supersedesId = CONNECTION_PUBLICATION;
    await expect(f.publish()).resolves.toEqual(f.receipt);
    expect(
      f.execute.mock.calls.some(([sql]) => /\bUPDATE\b/.test(sql.text)),
    ).toBe(false);
  });

  it.each([0, 1])(
    'refuses existing plan/map rows rather than filling or rewriting a partial version (%s)',
    async (index) => {
      const f = fixture(projectionFixtures()[index]);
      f.present.mockReturnValue([{ present: true }]);
      await expect(f.publish()).rejects.toEqual(
        hasCode('CATALOGUE_EXISTING_ROWS_REQUIRE_OWNER'),
      );
      expect(f.execute).toHaveBeenCalledTimes(1);
    },
  );

  it('requires a governed connection publication before publishing a schema', async () => {
    const f = fixture(projectionFixtures()[5]);
    f.connection.mockReturnValue([]);
    await expect(f.publish()).rejects.toEqual(
      hasCode('CATALOGUE_CONNECTION_PUBLICATION_REQUIRED'),
    );
    expect(f.execute).toHaveBeenCalledTimes(1);
  });

  it('propagates source, grant, target, journal and indeterminate transport failures without success', async () => {
    const source = fixture();
    source.load.mockRejectedValue(new Error('source unavailable'));
    await expect(source.publish()).rejects.toThrow('source unavailable');
    const grant = fixture();
    grant.review.isPlatformReviewer.mockRejectedValue(
      new Error('grant unavailable'),
    );
    await expect(grant.publish()).rejects.toThrow('grant unavailable');
    const target = fixture();
    target.execute
      .mockResolvedValueOnce(1)
      .mockRejectedValueOnce(new Error('target refused'));
    await expect(target.publish()).rejects.toThrow('target refused');
    const journal = fixture();
    journal.query.mockImplementation((sql) => {
      if (
        sql.text.includes('INSERT INTO public.governed_catalogue_publications')
      )
        throw new Error('journal refused');
      return Promise.resolve(
        sql.text.includes('SELECT EXISTS') ? [{ present: false }] : [],
      );
    });
    await expect(journal.publish()).rejects.toThrow('journal refused');
  });

  it('routes only commercial families through the authoritative price-list port', async () => {
    const f = fixture();
    const loadApprovedProjection = jest.fn().mockResolvedValue(f.s);
    const source = new PriceListPublicationSource({ loadApprovedProjection });
    for (const p of projectionFixtures()) {
      await source.load(f.tx, requestFor(reviewed(p)));
    }
    expect(loadApprovedProjection).toHaveBeenCalledTimes(2);
    expect(loadApprovedProjection).toHaveBeenNthCalledWith(
      1,
      f.tx,
      requestFor(f.s),
    );
    expect(loadApprovedProjection).toHaveBeenNthCalledWith(
      2,
      f.tx,
      requestFor(reviewed(projectionFixtures()[1])),
    );
  });

  it('binds the Nest service to the transaction and source/reviewer ports; default bindings refuse', async () => {
    const f = fixture();
    // Keep the fixture window around the service's real clock without inventing policy defaults.
    f.s.reviewedAt = new Date('2000-01-01');
    f.s.effectiveFrom = new Date('2000-01-01');
    f.s.effectiveTo = new Date('2100-01-01');
    const transaction = jest.fn(
      (work: (tx: PublicationTx) => Promise<PublicationReceipt>) => work(f.tx),
    );
    const module = await Test.createTestingModule({
      providers: [
        CataloguePublicationService,
        { provide: PrismaService, useValue: { $transaction: transaction } },
        { provide: PUBLICATION_SOURCE_PORT, useValue: f.source },
        { provide: PUBLICATION_REVIEW_PORT, useValue: f.review },
      ],
    }).compile();
    const service = await authorService(module);
    await expect(service.publish(requestFor(f.s))).resolves.toEqual(f.receipt);
    expect(transaction).toHaveBeenCalledTimes(1);
    await module.close();
    const denied = await Test.createTestingModule({
      providers: [
        CataloguePublicationService,
        { provide: PrismaService, useValue: { $transaction: transaction } },
      ],
    }).compile();
    const refusing = await authorService(denied);
    await expect(refusing.publish(requestFor(f.s))).rejects.toEqual(
      hasCode('CATALOGUE_SOURCE_UNAVAILABLE'),
    );
    await denied.close();
    await expect(new NoPublicationSource().load()).resolves.toBeNull();
    await expect(
      new NoPublicationReview().isInstitutionReviewer(),
    ).resolves.toBe(false);
    await expect(new NoPublicationReview().isPlatformReviewer()).resolves.toBe(
      false,
    );
  });

  it.each(projectionFixtures())(
    'validates malformed $family evidence rather than relying on database defaults',
    (p) => {
      const s = reviewed(p);
      switch (p.family) {
        case 'plan_entitlements':
          p.rows = [];
          break;
        case 'entitlement_operation_maps':
          p.retainedOperations = ['REPORT_CREATE'];
          break;
        case 'provider_operation_contracts':
          p.payloadMaxBytes = 0;
          break;
        case 'lms_video_provider_profiles':
          p.providerRef = 'https://not-evidence.test';
          break;
        case 'exchange_connections':
          p.certificationRef = '';
          break;
        case 'exchange_schema_versions':
          p.effectiveFrom = '2026-02-31';
          break;
        case 'identifier_mappings':
          p.verifiedEvidenceRef = '';
          break;
        case 'webhook_event_types':
          p.allowedFields = [];
          break;
      }
      expect(() => validatePublication(requestFor(s), s, NOW)).toThrow(
        HttpException,
      );
    },
  );

  it('accepts explicit nullable and date-bounded evidence without converting unknown into clear', () => {
    for (const p of projectionFixtures()) {
      if (p.family === 'lms_video_provider_profiles') {
        p.providerRef = 'test-provider';
        p.countryCode = 'KE';
      }
      if (p.family === 'exchange_schema_versions') p.effectiveTo = '2027-01-01';
      if (p.family === 'identifier_mappings') p.effectiveTo = null;
      const s = reviewed(p);
      expect(() => validatePublication(requestFor(s), s, NOW)).not.toThrow();
    }
  });
});
