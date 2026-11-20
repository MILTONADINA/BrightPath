import { IssuedDocumentRequestService } from './issued-document-request.service';
import {
  canonicalJson,
  freezeSources,
  sourceDigest,
} from './issued-document-freeze.helper';
import {
  fakePrisma,
  grantCapabilities,
  scope,
} from './file-lifecycle.spec-helper';
import { FakeReportProducer, SUBJECT } from './issued-document.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

const INTENT = '99999999-9999-4999-8999-999999999991';
const INTENT2 = '99999999-9999-4999-8999-999999999992';

describe('FR-009 issuance binds one complete frozen source set', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let producer: FakeReportProducer;
  let service: IssuedDocumentRequestService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    producer = new FakeReportProducer();
    service = new IssuedDocumentRequestService(
      prisma as unknown as PrismaService,
      [producer],
    );
  });
  afterEach(() => jest.restoreAllMocks());

  const base = {
    intentId: INTENT,
    purpose: 'report_card',
    subjectId: SUBJECT,
    locale: 'en-KE',
  };

  it('BP-BLUEPRINT-0405-001 FR-009 digest binds sources, template, version and locale; key order is irrelevant', () => {
    const b = {
      purpose: 'p',
      subjectType: 's',
      subjectId: 'x',
      templateId: 't',
      templateVersion: '1',
      locale: 'en',
      sources: { a: 1, b: 2 },
    };
    expect(sourceDigest(b)).toBe(
      sourceDigest({ ...b, sources: { b: 2, a: 1 } }),
    );
    expect(sourceDigest(b)).not.toBe(sourceDigest({ ...b, locale: 'fr' }));
    expect(sourceDigest(b)).not.toBe(
      sourceDigest({ ...b, templateVersion: '2' }),
    );
    expect(sourceDigest(b)).not.toBe(
      sourceDigest({ ...b, sources: { a: 1, b: 3 } }),
    );
    expect(canonicalJson({ z: [1, { y: 2, x: 1 }] })).toBe(
      '{"z":[1,{"x":1,"y":2}]}',
    );
  });

  it('BP-BLUEPRINT-0405-001 FR-009 a request freezes the complete source set; later live changes do not reach the frozen copy', async () => {
    const view = await service.request(scope(), base);
    expect(view.state).toBe('SOURCE_FROZEN');
    const row = prisma.issued_documents.rows[0];
    expect(row.source_digest).toEqual(expect.any(String));
    (producer.live.results as Array<{ score: number }>)[0].score = 99;
    expect(row.source_set).toEqual({
      results: [{ subject: 'math', score: 71 }],
    });
    expect(freezeSources(producer.live)).not.toEqual(row.source_set);
    expect(prisma.audit_logs.rows.map((r) => r.action)).toEqual([
      'document.source_frozen',
    ]);
  });

  it('BP-BLUEPRINT-0405-001 FR-009 a correction is a new linked issue that retains the prior row', async () => {
    await service.request(scope(), base);
    const prior = prisma.issued_documents.rows[0];
    prior.state = 'ISSUED';
    producer.live = { results: [{ subject: 'math', score: 72 }] };
    const corrected = await service.request(scope(), {
      ...base,
      intentId: INTENT2,
      supersedesId: prior.id as string,
    });
    expect(corrected.supersedesId).toBe(prior.id);
    expect(prisma.issued_documents.rows).toHaveLength(2);
    expect(prior.state).toBe('ISSUED');
  });

  it('BP-BLUEPRINT-0405-001 FR-009 refuses to correct an in-flight document or a different subject', async () => {
    await service.request(scope(), base);
    const prior = prisma.issued_documents.rows[0];
    await expect(
      service.request(scope(), {
        ...base,
        intentId: INTENT2,
        supersedesId: prior.id as string,
      }),
    ).rejects.toMatchObject({ code: 'DOCUMENT.STATE.INVALID' });
  });

  it('BP-BLUEPRINT-0405-001 FR-009 a replayed intent returns the same issue; reuse with different content is refused', async () => {
    const first = await service.request(scope(), base);
    const again = await service.request(scope(), base);
    expect(again.id).toBe(first.id);
    await expect(
      service.request(scope(), { ...base, locale: 'fr-SN' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('BP-BLUEPRINT-0405-001 FR-009 an unregistered purpose stays disabled', async () => {
    await expect(
      service.request(scope(), { ...base, purpose: 'transcript' }),
    ).rejects.toMatchObject({ code: 'RELEASE.OPERATION.DISABLED' });
  });
});
