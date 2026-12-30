import { readFileSync } from 'fs';
import { join } from 'path';
import { IssuedDocumentRequestService } from './issued-document-request.service';
import { IssuedDocumentGenerationService } from './issued-document-generation.service';
import { IssuedDocumentIssueService } from './issued-document-issue.service';
import { IssuedDocumentReadService } from './issued-document-read.service';
import { ISSUED_BUCKET, PROMOTED_BUCKET } from './file-object-store.port';
import { UnconfiguredIssuerKeyring } from './issued-document.ports';
import {
  fakePrisma,
  grantCapabilities,
  InMemoryObjectStore,
  PDF_BYTES,
  scope,
  SCHOOL,
  TENANT,
} from './file-lifecycle.spec-helper';
import {
  FakeKeyring,
  FakeReportProducer,
  SUBJECT,
} from './issued-document.spec-helper';
import { sha256Hex } from './file-byte-verification.helper';
import { findScopedDocument } from './issued-document-record.helper';
import type { PrismaService } from '../prisma/prisma.service';

const INTENT = '99999999-9999-4999-8999-999999999971';

describe('FR-011 no upload, quarantine or scan status establishes issuance or issuer authority', () => {
  let prisma: ReturnType<typeof fakePrisma>;
  let store: InMemoryObjectStore;
  let producer: FakeReportProducer;
  let p: PrismaService;

  beforeEach(() => {
    grantCapabilities('all');
    prisma = fakePrisma();
    store = new InMemoryObjectStore();
    producer = new FakeReportProducer();
    p = prisma as unknown as PrismaService;
  });
  afterEach(() => jest.restoreAllMocks());

  async function verifiedDocument(): Promise<string> {
    const { id } = await new IssuedDocumentRequestService(p, [
      producer,
    ]).request(scope(), {
      intentId: INTENT,
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
    });
    await new IssuedDocumentGenerationService(p, store, [producer]).generate(
      scope(),
      id,
    );
    return id;
  }

  async function usableUploadLookingLikeAReport(): Promise<string> {
    const row = await prisma.file_records.create({
      data: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        path: 'opaque/x',
        file_name: 'Official Report Card.pdf',
        mime_type: 'application/pdf',
        lifecycle_state: 'USABLE',
        verified_digest: sha256Hex(PDF_BYTES),
        promoted_digest: sha256Hex(PDF_BYTES),
        promoted_object_ref: 'promoted/x',
        scan_result: 'CLEAN',
      },
    });
    store.put(PROMOTED_BUCKET, 'promoted/x', PDF_BYTES);
    return row.id as string;
  }

  it('BP-BLUEPRINT-0405-001 FR-011 a USABLE upload cannot be listed, read, issued or verified as an issued document (SC-006)', async () => {
    const uploadId = await usableUploadLookingLikeAReport();
    const reader = new IssuedDocumentReadService(p, store, new FakeKeyring());
    const issuer = new IssuedDocumentIssueService(p, store, new FakeKeyring());
    expect((await reader.list(scope(), {})).items).toHaveLength(0);
    await expect(reader.get(scope(), uploadId)).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    await expect(reader.readArtifact(scope(), uploadId)).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    await expect(issuer.issue(scope(), uploadId)).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
  });

  it('BP-BLUEPRINT-0405-001 FR-011 issuance requires an issuer key that binds the exact bytes; none is configured by default', async () => {
    const id = await verifiedDocument();
    await expect(
      new IssuedDocumentIssueService(
        p,
        store,
        new UnconfiguredIssuerKeyring(),
      ).issue(scope(), id),
    ).rejects.toMatchObject({ code: 'DOCUMENT.ISSUER.REQUIRED' });
    expect(prisma.issued_documents.rows[0].state).toBe('VERIFIED');

    const keyring = new FakeKeyring();
    const view = await new IssuedDocumentIssueService(p, store, keyring).issue(
      scope(),
      id,
    );
    expect(view.state).toBe('ISSUED');
    expect(prisma.issued_documents.rows[0]).toMatchObject({
      issuer_key_id: 'test-key-1',
    });
    const read = await new IssuedDocumentReadService(
      p,
      store,
      keyring,
    ).readArtifact(scope(), id);
    expect(read.verified).toBe(true);
  });

  it('BP-BLUEPRINT-0405-001 FR-011 a signature from another key, or changed artifact bytes, never verifies', async () => {
    const id = await verifiedDocument();
    await new IssuedDocumentIssueService(p, store, new FakeKeyring()).issue(
      scope(),
      id,
    );
    const otherKey = new IssuedDocumentReadService(
      p,
      store,
      new FakeKeyring('different-test-key'),
    );
    await expect(otherKey.readArtifact(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.ISSUER.REQUIRED',
    });
    store.put(
      ISSUED_BUCKET,
      prisma.issued_documents.rows[0].artifact_ref as string,
      PDF_BYTES,
    );
    const sameKey = new IssuedDocumentReadService(p, store, new FakeKeyring());
    await expect(sameKey.readArtifact(scope(), id)).rejects.toMatchObject({
      code: 'DOCUMENT.ISSUER.REQUIRED',
    });
  });

  it('BP-BLUEPRINT-0405-001 FR-011 issue is a separate capability from upload and scan', async () => {
    const id = await verifiedDocument();
    jest.restoreAllMocks();
    grantCapabilities([
      'file.reserve',
      'file.confirm',
      'file.promote',
      'file.scan',
      'file.attach',
      'file.read',
    ]);
    await expect(
      new IssuedDocumentIssueService(p, store, new FakeKeyring()).issue(
        scope(),
        id,
      ),
    ).rejects.toMatchObject({ code: 'OPERATION.NOT_PERMITTED' });
  });

  it('BP-BLUEPRINT-0405-001 FR-011 issuance code never reads file_records (static check)', () => {
    for (const source of [
      readFileSync(
        join(__dirname, 'issued-document-request.service.ts'),
        'utf8',
      ),
      readFileSync(
        join(__dirname, 'issued-document-generation.service.ts'),
        'utf8',
      ),
      readFileSync(join(__dirname, 'issued-document-issue.service.ts'), 'utf8'),
      readFileSync(join(__dirname, 'issued-document-read.service.ts'), 'utf8'),
      readFileSync(join(__dirname, 'issued-document-record.helper.ts'), 'utf8'),
    ]) {
      expect(source).not.toMatch(/file_records|lifecycle_state|scan_result/);
    }
  });

  it('BP-BLUEPRINT-0405-001 FR-011 behaviour: request, generate, issue and read never touch the upload table', async () => {
    const uploadId = await usableUploadLookingLikeAReport();
    const touched = new Set<string>();
    const record = <T extends object>(target: T): T =>
      new Proxy(target, {
        get(t, key, receiver) {
          const value: unknown = Reflect.get(t, key, receiver);
          if (typeof key !== 'string') return value;
          touched.add(key);
          if (key === '$transaction' && typeof value === 'function') {
            return (arg: unknown) =>
              typeof arg === 'function'
                ? value.call(t, (tx: object) => arg(record(tx)))
                : value.call(t, arg);
          }
          return value;
        },
      });
    const db = record(p);
    const { id } = await new IssuedDocumentRequestService(db, [
      producer,
    ]).request(scope(), {
      intentId: INTENT,
      purpose: 'report_card',
      subjectId: SUBJECT,
      locale: 'en-KE',
    });
    await new IssuedDocumentGenerationService(db, store, [producer]).generate(
      scope(),
      id,
    );
    const keyring = new FakeKeyring();
    await expect(
      new IssuedDocumentIssueService(db, store, keyring).issue(scope(), id),
    ).resolves.toMatchObject({
      state: 'ISSUED',
    });
    const reader = new IssuedDocumentReadService(db, store, keyring);
    expect((await reader.list(scope(), {})).items).toHaveLength(1);
    await expect(reader.readArtifact(scope(), id)).resolves.toMatchObject({
      verified: true,
    });
    await expect(findScopedDocument(db, scope(), id)).resolves.toMatchObject({
      id,
    });
    await expect(
      findScopedDocument(db, scope(), uploadId),
    ).rejects.toMatchObject({
      code: 'RESOURCE.NOT_FOUND',
    });
    expect(touched.has('issued_documents')).toBe(true);
    expect(touched.has('file_records')).toBe(false);
  });
});
