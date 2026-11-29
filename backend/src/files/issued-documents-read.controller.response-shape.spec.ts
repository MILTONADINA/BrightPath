import { publishedBinarySuccess } from '../common/testing/binary-response.spec-helper';
import { IssuedDocumentsReadController } from './issued-documents-read.controller';

/**
 * INV-CONTRACT-023: the issued-document content read sends the verified
 * artifact bytes with `promotedContentHeaders('application/pdf')`, so its 200
 * publishes a binary string under exactly that media type. The reader is a
 * stub returning verified bytes; the role read runs on a Prisma double.
 */
const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL = '20000000-0000-4000-8000-000000000001';
const ACTOR = '30000000-0000-4000-8000-000000000001';
const DOCUMENT = '40000000-0000-4000-8000-000000000001';

describe('INV-CONTRACT-023 issued document content publishes a binary 200', () => {
  it('content: the bytes are sent under the published media type', async () => {
    const bytes = Buffer.from('%PDF-1.7 issued');
    const reader = {
      readArtifact: jest.fn(async () => ({ bytes, verified: true as const })),
    };
    const prisma = { user_roles: { findMany: jest.fn(async () => []) } };
    const controller = new IssuedDocumentsReadController(
      prisma as never,
      reader as never,
    );
    const sent: { headers?: Record<string, string>; body?: unknown } = {};
    const res = {
      set(headers: Record<string, string>) {
        sent.headers = headers;
        return res;
      },
      send(body: unknown) {
        sent.body = body;
        return res;
      },
    };
    const req = { user: { sub: ACTOR, tenant_id: TENANT } };
    await controller.content(
      DOCUMENT,
      { organization_id: SCHOOL },
      req as never,
      res as never,
    );
    const published = publishedBinarySuccess(
      IssuedDocumentsReadController,
      'content',
    );
    expect(published.binary).toBe(true);
    expect(published.produces).toEqual([sent.headers?.['Content-Type']]);
    expect(sent.body).toBe(bytes);
  });
});
