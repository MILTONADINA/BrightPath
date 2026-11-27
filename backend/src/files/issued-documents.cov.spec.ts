jest.mock('./file-lifecycle-authority.helper', () => ({
  assertFileLifecycleAuthority: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./issued-document-record.helper', () => ({
  findScopedDocument: jest.fn(),
  transitionDocument: jest.fn(),
  toIssuedDocumentView: jest.fn((row: any) => ({
    id: row.id,
    state: row.state,
  })),
}));

import { Prisma } from '@prisma/client';
import {
  findScopedDocument,
  transitionDocument,
} from './issued-document-record.helper';
import { IssuedDocumentGenerationService } from './issued-document-generation.service';
import { IssuedDocumentIssueService } from './issued-document-issue.service';
import { IssuedDocumentRequestService } from './issued-document-request.service';
import { sha256Hex } from './file-byte-verification.helper';
import {
  FakeKeyring,
  FakeReportProducer,
  SUBJECT,
} from './issued-document.spec-helper';

const find = findScopedDocument as jest.Mock;
const transition = transitionDocument as jest.Mock;
const scope = {
  tenantId: 'tn',
  organizationId: 'org',
  actorId: 'actor',
  roles: [],
} as any;
const prisma: any = {
  issued_documents: { findFirst: jest.fn(), create: jest.fn() },
};

beforeEach(() => {
  jest.clearAllMocks();
  transition.mockResolvedValue(true);
});

describe('IssuedDocumentGenerationService', () => {
  const producer = new FakeReportProducer();
  const frozenRow = (over: Record<string, unknown> = {}) => ({
    id: 'd1',
    tenant_id: 'tn',
    state: 'SOURCE_FROZEN',
    purpose: 'report_card',
    subject_type: 'student',
    subject_id: SUBJECT,
    template_id: 'report-card',
    template_version: '1',
    locale: 'en',
    source_set: {},
    source_digest: 'x',
    attempt_count: 0,
    ...over,
  });
  const svc = (store: any) =>
    new IssuedDocumentGenerationService(prisma, store, [producer]);

  it('returns an already VERIFIED or ISSUED document without regenerating', async () => {
    find.mockResolvedValue(frozenRow({ state: 'VERIFIED' }));
    const store = { writeOnce: jest.fn(), readObject: jest.fn() };
    await expect(svc(store).generate(scope, 'd1')).resolves.toEqual({
      id: 'd1',
      state: 'VERIFIED',
    });
    expect(store.writeOnce).not.toHaveBeenCalled();
    expect(transition).not.toHaveBeenCalled();
  });

  it('refuses when another generation already claimed the row', async () => {
    find.mockResolvedValue(frozenRow());
    transition.mockResolvedValue(false);
    await expect(
      svc({ writeOnce: jest.fn(), readObject: jest.fn() }).generate(
        scope,
        'd1',
      ),
    ).rejects.toMatchObject({
      code: expect.stringContaining('DOCUMENT'),
    });
  });

  it('fails the generation when the stored artifact does not read back with the same digest', async () => {
    find.mockResolvedValue(frozenRow());
    const store = {
      writeOnce: jest.fn().mockResolvedValue('CREATED'),
      readObject: jest
        .fn()
        .mockResolvedValue({ version: 'v', bytes: Buffer.from('tampered') }),
    };
    await expect(svc(store).generate(scope, 'd1')).rejects.toMatchObject({
      details: { reason: 'ARTIFACT_STORE_MISMATCH' },
    });
    expect(transition).toHaveBeenLastCalledWith(
      prisma,
      scope,
      expect.anything(),
      'FAILED',
      'document.failed',
      {
        failure_reason: 'ARTIFACT_STORE_MISMATCH',
      },
    );
  });

  it('fails the generation when the stored artifact is missing', async () => {
    find.mockResolvedValue(frozenRow());
    const store = {
      writeOnce: jest.fn().mockResolvedValue('CREATED'),
      readObject: jest.fn().mockResolvedValue(null),
    };
    await expect(svc(store).generate(scope, 'd1')).rejects.toMatchObject({
      details: { reason: 'ARTIFACT_STORE_MISMATCH' },
    });
    expect(transition).toHaveBeenLastCalledWith(
      prisma,
      scope,
      expect.anything(),
      'FAILED',
      'document.failed',
      {
        failure_reason: 'ARTIFACT_STORE_MISMATCH',
      },
    );
  });
});

describe('IssuedDocumentIssueService', () => {
  const bytes = Buffer.from('%PDF issued');
  const verified = (over: Record<string, unknown> = {}) => ({
    id: 'd1',
    state: 'VERIFIED',
    artifact_ref: 'tn/ref',
    artifact_digest: sha256Hex(bytes),
    ...over,
  });
  const svc = (store: any, keyring: any = new FakeKeyring()) =>
    new IssuedDocumentIssueService(prisma, store, keyring);

  it('returns an already ISSUED document unchanged', async () => {
    find.mockResolvedValue(verified({ state: 'ISSUED' }));
    const store = { readObject: jest.fn() };
    await expect(svc(store).issue(scope, 'd1')).resolves.toEqual({
      id: 'd1',
      state: 'ISSUED',
    });
    expect(store.readObject).not.toHaveBeenCalled();
  });

  it('records CONFLICT and refuses when the stored bytes changed or vanished', async () => {
    find.mockResolvedValue(verified());
    for (const read of [
      { version: 'v', bytes: Buffer.from('changed') },
      null,
    ]) {
      transition.mockClear();
      await expect(
        svc({ readObject: jest.fn().mockResolvedValue(read) }).issue(
          scope,
          'd1',
        ),
      ).rejects.toMatchObject({
        code: expect.stringContaining('CONFLICT'),
      });
      expect(transition).toHaveBeenCalledWith(
        prisma,
        scope,
        expect.anything(),
        'CONFLICT',
        'document.conflict',
        {
          conflict_reason: 'ARTIFACT_BYTES_CHANGED',
        },
      );
    }
  });

  it('refuses when the document changed during issuance', async () => {
    find.mockResolvedValue(verified());
    transition.mockResolvedValue(false);
    const store = {
      readObject: jest.fn().mockResolvedValue({ version: 'v', bytes }),
    };
    await expect(svc(store).issue(scope, 'd1')).rejects.toMatchObject({
      code: expect.stringContaining('DOCUMENT'),
    });
  });
});

describe('IssuedDocumentRequestService source freeze', () => {
  const producer = new FakeReportProducer();
  const created = {
    id: 'd1',
    purpose: 'report_card',
    subject_type: 'student',
    subject_id: SUBJECT,
    template_id: 'report-card',
    template_version: '1',
    locale: 'en',
  };
  const input = {
    intentId: 'i',
    purpose: 'report_card',
    subjectId: SUBJECT,
    locale: 'en',
  };
  const svc = () => new IssuedDocumentRequestService(prisma, [producer]);
  beforeEach(() => {
    prisma.issued_documents.findFirst.mockResolvedValue(null);
    prisma.issued_documents.create.mockResolvedValue(created);
  });

  it('marks the row FAILED and refuses when the exact source was already issued (P2002)', async () => {
    const unique = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'x',
    });
    transition.mockRejectedValueOnce(unique).mockResolvedValue(true);
    await expect(svc().request(scope, input)).rejects.toMatchObject({
      code: expect.stringContaining('DOCUMENT'),
    });
    expect(transition).toHaveBeenLastCalledWith(
      prisma,
      scope,
      created,
      'FAILED',
      'document.failed',
      {
        failure_reason: 'SOURCE_ALREADY_ISSUED',
      },
    );
  });

  it('rethrows any other freeze error unchanged', async () => {
    const boom = new Error('db down');
    transition.mockRejectedValue(boom);
    await expect(svc().request(scope, input)).rejects.toBe(boom);
  });

  it('refuses when the freeze compare-and-set lost', async () => {
    transition.mockResolvedValue(false);
    await expect(svc().request(scope, input)).rejects.toMatchObject({
      code: expect.stringContaining('DOCUMENT'),
    });
  });
});
