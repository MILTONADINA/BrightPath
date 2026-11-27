import { IssuedDocumentRequestService } from './issued-document-request.service';
import {
  artifactAddress,
  IssuedDocumentGenerationService,
} from './issued-document-generation.service';
import { IssuedDocumentReadService } from './issued-document-read.service';
import { ISSUED_BUCKET } from './file-object-store.port';
import { sha256Hex } from './file-byte-verification.helper';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  scope,
  TENANT,
} from './file-lifecycle.spec-helper';
import {
  FakeKeyring,
  FakeReportProducer,
  SUBJECT,
} from './issued-document.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';

const INTENT = '99999999-9999-4999-8999-999999999981';

describe('FR-008 documents are backend-generated, versioned, content-addressed projections', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let producer: FakeReportProducer;
  let requests: IssuedDocumentRequestService;
  let generation: IssuedDocumentGenerationService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    producer = new FakeReportProducer();
    const p = prisma as unknown as PrismaService;
    requests = new IssuedDocumentRequestService(p, [producer]);
    generation = new IssuedDocumentGenerationService(p, store, [producer]);
  });
  afterEach(() => jest.restoreAllMocks());

  const request = () =>
    requests.request(scope(), {
      intentId: INTENT,
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
    });

  it('BP-BLUEPRINT-0405-001 FR-008 renders from the frozen set and stores the artifact at its content address', async () => {
    const { id } = await request();
    const view = await generation.generate(scope(), id);
    expect(view.state).toBe('VERIFIED');
    const row = prisma.issued_documents.rows[0];
    expect(row.artifact_ref).toBe(
      artifactAddress(TENANT, row.artifact_digest as string),
    );
    const stored = await store.readObject(
      ISSUED_BUCKET,
      row.artifact_ref as string,
    );
    expect(sha256Hex(stored!.bytes)).toBe(row.artifact_digest);
    expect(row.template_version).toBe('1');
    expect(prisma.audit_logs.rows.map((r) => r.action)).toEqual([
      'document.source_frozen',
      'document.generating',
      'document.verified',
    ]);
  });

  it('BP-BLUEPRINT-0405-001 FR-008 the same frozen generation reproduces the same content address', async () => {
    const { id } = await request();
    await generation.generate(scope(), id);
    const first = prisma.issued_documents.rows[0].artifact_digest;
    const rendered = await producer.render(
      prisma.issued_documents.rows[0].source_set as never,
      'en-KE',
    );
    expect(sha256Hex(rendered.bytes)).toBe(first);
  });

  it('BP-BLUEPRINT-0405-001 FR-008 a render failure is FAILED with nothing issued, and is retried as the same frozen generation', async () => {
    const { id } = await request();
    producer.failRender = true;
    await expect(generation.generate(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.STATE.INVALID',
    });
    expect(prisma.issued_documents.rows[0].state).toBe('FAILED');
    // Nothing issued: the failed row carries no artifact (absent or null).
    expect(prisma.issued_documents.rows[0].artifact_ref ?? null).toBeNull();
    producer.failRender = false;
    const digest = prisma.issued_documents.rows[0].source_digest;
    await expect(generation.generate(scope(), id)).resolves.toMatchObject({
      state: 'VERIFIED',
    });
    expect(prisma.issued_documents.rows[0]).toMatchObject({
      source_digest: digest,
      attempt_count: 2,
    });
  });

  it('BP-BLUEPRINT-0405-001 FR-008 lists are scoped and bounded to 100 per page', async () => {
    const reader = new IssuedDocumentReadService(
      prisma as unknown as PrismaService,
      store,
      new FakeKeyring(),
    );
    const findMany = jest.spyOn(prisma.issued_documents, 'findMany');
    await reader.list(scope(), { limit: 10_000 });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: scope().organizationId,
        }),
      }),
    );
  });

  it('BP-BLUEPRINT-0405-001 FR-008 a template change refuses to retry the frozen generation', async () => {
    const { id } = await request();
    Object.assign(producer, { templateVersion: '2' });
    await expect(generation.generate(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.STATE.INVALID',
    });
  });
});
