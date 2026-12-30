jest.mock('./file-content-proxy-admission.helper', () => ({
  assertProxyReadAdmitted: jest.fn().mockResolvedValue(undefined),
}));
import { ApiFileIssuanceController } from './api-file-issuance.controller';
import { IssuedDocumentsController } from './issued-documents.controller';
import { IssuedDocumentsReadController } from './issued-documents-read.controller';
import { FileLifecycleController } from './file-lifecycle.controller';
import { FileLifecycleReadController } from './file-lifecycle-read.controller';
import { assertProxyReadAdmitted } from './file-content-proxy-admission.helper';
import {
  resolveFileLifecycleScope,
  promotedContentHeaders,
} from './api-file-issuance.helper';

const T = '11111111-1111-4111-8111-111111111111';
const U = '22222222-2222-4222-8222-222222222222';
const ORG = '33333333-3333-4333-8333-333333333333';
const ID = '44444444-4444-4444-8444-444444444444';
const KEY = '55555555-5555-4555-8555-555555555555';

const req = (): any => ({ user: { tenant_id: T, sub: U } });
const prisma = (): any => ({
  user_roles: {
    findMany: jest
      .fn()
      .mockResolvedValue([{ role: 'ADMIN', organization_id: ORG }]),
  },
});
const scope = {
  tenantId: T,
  organizationId: ORG,
  actorId: U,
  roles: expect.any(Array),
};

describe('resolveFileLifecycleScope / promotedContentHeaders', () => {
  it('derives tenant, actor and school-effective roles from the verified principal', async () => {
    const p = prisma();
    await expect(resolveFileLifecycleScope(p, req(), ORG)).resolves.toEqual(
      scope,
    );
    expect(p.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { user_id: U, tenant_id: T } }),
    );
  });

  it('refuses a request with no tenant or actor', async () => {
    await expect(
      resolveFileLifecycleScope(prisma(), { user: {} } as any, ORG),
    ).rejects.toBeDefined();
  });

  it('forces download, no sniffing and no caching', () => {
    expect(promotedContentHeaders('application/pdf')).toMatchObject({
      'Content-Type': 'application/pdf',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });
  });
});

describe('ApiFileIssuanceController', () => {
  const mk = () => {
    const reservations = { reserve: jest.fn().mockResolvedValue('r') };
    const confirmation = {
      confirmIntoQuarantine: jest.fn().mockResolvedValue('c'),
    };
    const promotion = { promote: jest.fn().mockResolvedValue('p') };
    const scanAttach = {
      scan: jest.fn().mockResolvedValue('s'),
      attach: jest.fn().mockResolvedValue('a'),
    };
    const ctl = new ApiFileIssuanceController(
      prisma(),
      reservations as any,
      confirmation as any,
      promotion as any,
      scanAttach as any,
    );
    return { ctl, reservations, confirmation, promotion, scanAttach };
  };

  it('reserve maps the dto into the scoped reservation call', async () => {
    const { ctl, reservations } = mk();
    await expect(
      ctl.reserve(
        {
          organization_id: ORG,
          category: 'c',
          file_name: 'f.pdf',
          mime_type: 'application/pdf',
          size_bytes: 5,
          intent_id: KEY,
        } as any,
        req(),
      ),
    ).resolves.toBe('r');
    expect(reservations.reserve).toHaveBeenCalledWith(scope, {
      category: 'c',
      fileName: 'f.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 5,
      intentId: KEY,
    });
  });

  it('confirm, promote, scan and attach pass the scope and id', async () => {
    const { ctl, confirmation, promotion, scanAttach } = mk();
    await expect(
      ctl.confirm(ID, { organization_id: ORG } as any, req()),
    ).resolves.toBe('c');
    expect(confirmation.confirmIntoQuarantine).toHaveBeenCalledWith(scope, ID);
    await expect(
      ctl.promote(ID, { organization_id: ORG } as any, req(), KEY),
    ).resolves.toBe('p');
    expect(promotion.promote).toHaveBeenCalledWith(scope, ID);
    await expect(
      ctl.scan(ID, { organization_id: ORG } as any, req()),
    ).resolves.toBe('s');
    expect(scanAttach.scan).toHaveBeenCalledWith(scope, ID);
    await expect(
      ctl.attach(
        ID,
        { organization_id: ORG, entity_type: 'student', entity_id: U } as any,
        req(),
        KEY,
      ),
    ).resolves.toBe('a');
    expect(scanAttach.attach).toHaveBeenCalledWith(scope, ID, {
      entityType: 'student',
      entityId: U,
    });
  });

  it('promote and attach refuse a missing idempotency key before any work', async () => {
    const { ctl, promotion, scanAttach } = mk();
    await expect(
      ctl.promote(ID, { organization_id: ORG } as any, req(), undefined),
    ).rejects.toBeDefined();
    await expect(
      ctl.attach(ID, { organization_id: ORG } as any, req(), undefined),
    ).rejects.toBeDefined();
    expect(promotion.promote).not.toHaveBeenCalled();
    expect(scanAttach.attach).not.toHaveBeenCalled();
  });
});

describe('IssuedDocumentsController', () => {
  it('request, generate and issue are scoped to the principal tenant and school', async () => {
    const requests = { request: jest.fn().mockResolvedValue('rq') };
    const generation = { generate: jest.fn().mockResolvedValue('g') };
    const issuance = { issue: jest.fn().mockResolvedValue('i') };
    const ctl = new IssuedDocumentsController(
      prisma(),
      requests as any,
      generation as any,
      issuance as any,
    );
    await expect(
      ctl.request(
        {
          organization_id: ORG,
          intent_id: KEY,
          purpose: 'transcript',
          subject_id: U,
          locale: 'en',
          supersedes_id: ID,
        } as any,
        req(),
      ),
    ).resolves.toBe('rq');
    expect(requests.request).toHaveBeenCalledWith(scope, {
      intentId: KEY,
      purpose: 'transcript',
      subjectId: U,
      locale: 'en',
      supersedesId: ID,
    });
    await expect(
      ctl.generate(ID, { organization_id: ORG } as any, req()),
    ).resolves.toBe('g');
    expect(generation.generate).toHaveBeenCalledWith(scope, ID);
    await expect(
      ctl.issue(ID, { organization_id: ORG } as any, req()),
    ).resolves.toBe('i');
    expect(issuance.issue).toHaveBeenCalledWith(scope, ID);
  });
});

describe('IssuedDocumentsReadController', () => {
  it('list, get and content use the scoped reader and send safe headers', async () => {
    const reader = {
      list: jest.fn().mockResolvedValue({ items: [] }),
      get: jest.fn().mockResolvedValue({ id: ID }),
      readArtifact: jest.fn().mockResolvedValue({ bytes: Buffer.from('pdf') }),
    };
    const ctl = new IssuedDocumentsReadController(prisma(), reader as any);
    await expect(
      ctl.list(
        {
          organization_id: ORG,
          limit: 10,
          cursor: 'c',
          state: 'ISSUED',
        } as any,
        req(),
      ),
    ).resolves.toEqual({ items: [] });
    expect(reader.list).toHaveBeenCalledWith(scope, {
      limit: 10,
      cursor: 'c',
      state: 'ISSUED',
    });
    await expect(
      ctl.get(ID, { organization_id: ORG } as any, req()),
    ).resolves.toEqual({ id: ID });
    expect(reader.get).toHaveBeenCalledWith(scope, ID);
    const send = jest.fn();
    const res: any = { set: jest.fn().mockReturnValue({ send }) };
    await ctl.content(ID, { organization_id: ORG } as any, req(), res);
    expect(reader.readArtifact).toHaveBeenCalledWith(scope, ID);
    expect(res.set).toHaveBeenCalledWith(
      expect.objectContaining({ 'Cache-Control': 'no-store' }),
    );
    expect(send).toHaveBeenCalledWith(Buffer.from('pdf'));
  });
});

describe('FileLifecycleController', () => {
  it('reject is tenant/actor scoped and requires an idempotency key', () => {
    const lifecycle = { reject: jest.fn().mockResolvedValue('x') };
    const ctl = new FileLifecycleController(lifecycle as any);
    ctl.reject(ID, KEY, req());
    expect(lifecycle.reject).toHaveBeenCalledWith(T, ID, U);
    expect(() => ctl.reject(ID, undefined, req())).toThrow();
  });
});

describe('FileLifecycleReadController', () => {
  it('lifecycle describes the file in the principal scope', async () => {
    const reader = {
      describe: jest.fn().mockResolvedValue('d'),
      readContent: jest.fn(),
    };
    const ctl = new FileLifecycleReadController(
      prisma(),
      reader as any,
      { current: jest.fn() } as any,
    );
    await expect(
      ctl.lifecycle(ID, { organization_id: ORG } as any, req()),
    ).resolves.toBe('d');
    expect(reader.describe).toHaveBeenCalledWith(scope, ID);
  });

  const PNG = { mimeType: 'image/png', bytes: Buffer.from('png') };
  const ENABLED = {
    current: jest.fn().mockResolvedValue({
      declaration: { profileId: 'p', maxBytes: 4, maxMillis: 60000 },
      generation: 1,
    }),
  };
  const gatedPrisma = () => {
    const p = prisma();
    p.file_records = {
      findFirst: jest.fn().mockResolvedValue({
        id: ID,
        path: `${T}/o.png`,
        file_name: 'o.png',
        mime_type: 'image/png',
        size_bytes: 3,
        organization_id: ORG,
        custody_state: 'USABLE',
        uploaded_by: null,
        entity_type: null,
        entity_id: null,
        created_at: new Date(0),
      }),
    };
    return p;
  };
  const streamRes = (writeError?: Error) => {
    const headers: Record<string, string> = {};
    const res = {
      headers,
      status: jest.fn(),
      setHeader: jest.fn((k: string, v: string) => {
        headers[k] = v;
      }),
      write: jest.fn((_c: Buffer, cb: (e?: Error) => void) => cb(writeError)),
      end: jest.fn(),
      destroy: jest.fn(),
    };
    return res;
  };
  const runContent = (ctl: FileLifecycleReadController, res: unknown) =>
    ctl.content(
      ID,
      { organization_id: ORG } as never,
      { ...req(), headers: {} },
      res as never,
    );

  it('content streams promoted bytes with download-only headers through the revalidation gate after admission', async () => {
    const reader = {
      describe: jest.fn(),
      readContent: jest.fn().mockResolvedValue(PNG),
    };
    const ctl = new FileLifecycleReadController(
      gatedPrisma(),
      reader as never,
      ENABLED as never,
    );
    const res = streamRes();
    await runContent(ctl, res);
    expect(reader.readContent).toHaveBeenCalledWith(scope, ID);
    expect(res.headers).toEqual(
      expect.objectContaining({
        'Content-Type': 'image/png',
        'X-Content-Type-Options': 'nosniff',
      }),
    );
    expect(res.write).toHaveBeenCalledWith(
      Buffer.from('png'),
      expect.any(Function),
    );
    expect(res.end).toHaveBeenCalled();
  });

  it('content rejects when a chunk write fails and never ends the response', async () => {
    const reader = {
      describe: jest.fn(),
      readContent: jest.fn().mockResolvedValue(PNG),
    };
    const ctl = new FileLifecycleReadController(
      gatedPrisma(),
      reader as never,
      ENABLED as never,
    );
    const res = streamRes(new Error('socket closed'));
    await expect(runContent(ctl, res)).rejects.toThrow('socket closed');
    expect(res.end).not.toHaveBeenCalled();
  });

  it('content refuses before reading bytes when admission fails', async () => {
    (assertProxyReadAdmitted as jest.Mock).mockRejectedValueOnce(
      new Error('disabled'),
    );
    const reader = { describe: jest.fn(), readContent: jest.fn() };
    const ctl = new FileLifecycleReadController(
      prisma(),
      reader as any,
      { current: jest.fn() } as any,
    );
    await expect(
      ctl.content(ID, { organization_id: ORG } as any, req(), {} as any),
    ).rejects.toBeDefined();
    expect(reader.readContent).not.toHaveBeenCalled();
  });
});
