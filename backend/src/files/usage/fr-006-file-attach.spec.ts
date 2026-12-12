/**
 * FR-006 / BP-FILE-ATTACH-001 behaviour: link one conclusively USABLE object
 * to one authorized business record and purpose.
 */
import 'reflect-metadata';
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  DENY_ALL_FILES_USE_GRANTS,
  FilesUseGrantSource,
} from '../../common/capabilities/durable-process-files-use.capabilities';
import { FilesAttachService } from './files-attach.service';
import { FileRecordResolver } from './files-use-policy';
import { DurableProcessAttachFileDto } from './dto/files-use-attach.dto';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const OBJECT = '44444444-4444-4444-8444-444444444444';
const RECORD = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const caller = { tenantId: TENANT, userId: USER };

const dto: DurableProcessAttachFileDto = {
  record_ref: { type: 'admission_application', id: RECORD },
  purpose: 'identity_document',
  intent_id: INTENT,
};

function object(state = 'USABLE', purpose = 'identity_document') {
  return {
    id: OBJECT,
    tenant_id: TENANT,
    organization_id: ORG,
    state,
    server_path: `${TENANT}/${ORG}/${purpose}/${OBJECT}`,
    purpose,
    bytes: BigInt(10),
    checksum: 'a'.repeat(64),
    content_type: 'application/pdf',
    legal_hold: false,
    created_by: USER,
  };
}

function resolver(live = true): FileRecordResolver {
  return {
    recordType: 'admission_application',
    purposes: ['identity_document'],
    resolve: jest.fn().mockResolvedValue({ live }),
  };
}

function setup(opts: {
  enabled?: boolean;
  found?: ReturnType<typeof object> | null;
  lockedState?: string;
  grants?: FilesUseGrantSource;
  resolvers?: FileRecordResolver[];
  existingLink?: {
    record_type: string;
    record_id: string;
    purpose: string;
  } | null;
  prior?: Record<string, unknown> | null;
}) {
  const tx = {
    $queryRaw: jest.fn().mockResolvedValue([
      {
        state: opts.lockedState ?? 'USABLE',
        checksum: 'a'.repeat(64),
        server_path: 'x',
        legal_hold: false,
      },
    ]),
    file_attachments: {
      findFirst: jest.fn().mockResolvedValue(opts.existingLink ?? null),
      create: jest.fn().mockImplementation(({ data }) =>
        Promise.resolve({
          id: 'att-1',
          revoked_at: null,
          created_at: new Date(0),
          ...data,
        }),
      ),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
    },
    file_objects: {
      findFirst: jest
        .fn()
        .mockResolvedValue(opts.found === undefined ? object() : opts.found),
    },
    file_attachments: {
      findFirst: jest.fn().mockResolvedValue(opts.prior ?? null),
    },
    $transaction: jest
      .fn()
      .mockImplementation((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const service = new FilesAttachService(
    prisma as never,
    { attach: opts.enabled ?? true, read: false, cleanup: false },
    opts.grants ?? { holds: jest.fn().mockResolvedValue(true) },
    opts.resolvers ?? [resolver()],
  );
  return { service, prisma, tx };
}

describe('feature 15 BP-FILE-ATTACH-001 FR-006 NOT_PROVEN (server clauses proven here; the client custody criteria 0064, 0325 and 0327 need the Flutter and portal runs): attach a usable file to an authorized record', () => {
  it('is denied before any domain read while the profile disables it (OWNER-FILE-001)', async () => {
    const { service, prisma } = setup({ enabled: false });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(prisma.file_objects.findFirst).not.toHaveBeenCalled();
  });

  it('scopes the object to tenant, school and the uploading caller (cross-tenant/caller => 404)', async () => {
    const { service, prisma } = setup({ found: null });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
    const where = prisma.file_objects.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: OBJECT,
      tenant_id: TENANT,
      created_by: USER,
    });
    expect(where.organization_id).toEqual({ in: [ORG] });
  });

  it.each(['QUARANTINED', 'REJECTED', 'EXPIRED', 'RESERVED', 'PURGED'])(
    'refuses a %s object even after a valid confirm (BP-BLUEPRINT-0638-AC-001)',
    async (state) => {
      const { service, prisma } = setup({ found: object(state) });
      await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
        code: ErrorCode.FILE_NOT_USABLE,
      });
      expect(prisma.$transaction).not.toHaveBeenCalled();
    },
  );

  it('re-checks USABLE under the row lock (scan verdict or expiry that raced wins)', async () => {
    const { service, tx } = setup({ lockedState: 'EXPIRED' });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_USABLE,
    });
    expect(tx.file_attachments.create).not.toHaveBeenCalled();
  });

  it('refuses a purpose other than the reserved one', async () => {
    const { service } = setup({ found: object('USABLE', 'medical_note') });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_PURPOSE_MISMATCH,
    });
  });

  it('is deny-by-default: no grant source => record hidden, nothing written', async () => {
    const { service, tx } = setup({ grants: DENY_ALL_FILES_USE_GRANTS });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_RECORD_NOT_FOUND,
    });
    expect(tx.file_attachments.create).not.toHaveBeenCalled();
  });

  it('refuses an unregistered record type', async () => {
    const { service } = setup({ resolvers: [] });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_RECORD_TYPE_UNSUPPORTED,
    });
  });

  it('refuses a revoked/withdrawn record (record revocation)', async () => {
    const { service, tx } = setup({ resolvers: [resolver(false)] });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_RECORD_NOT_FOUND,
    });
    expect(tx.file_attachments.create).not.toHaveBeenCalled();
  });

  it('refuses a duplicate link and a link to a second record', async () => {
    const dup = setup({
      existingLink: {
        record_type: 'admission_application',
        record_id: RECORD,
        purpose: 'identity_document',
      },
    });
    await expect(dup.service.attach(OBJECT, dto, caller)).rejects.toMatchObject(
      {
        code: ErrorCode.FILE_ATTACH_DUPLICATE,
      },
    );
    const other = setup({
      existingLink: {
        record_type: 'admission_application',
        record_id: OBJECT,
        purpose: 'identity_document',
      },
    });
    await expect(
      other.service.attach(OBJECT, dto, caller),
    ).rejects.toMatchObject({
      code: ErrorCode.FILE_ATTACH_ALREADY_LINKED,
    });
  });

  it('links with tenant+school scope, writes an audit row, and never returns a path or URL', async () => {
    const { service, tx } = setup({});
    const res = await service.attach(OBJECT, dto, caller);
    expect(tx.file_attachments.create.mock.calls[0][0].data).toMatchObject({
      object_id: OBJECT,
      tenant_id: TENANT,
      organization_id: ORG,
      record_type: 'admission_application',
      record_id: RECORD,
      intent_id: INTENT,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    expect(res).not.toHaveProperty('server_path');
    expect(JSON.stringify(res)).not.toMatch(/server_path|https?:|signedUrl/);
    expect(res.replayed).toBe(false);
  });

  it('replays an identical intent without a second write', async () => {
    const prior = {
      id: 'att-1',
      object_id: OBJECT,
      record_type: 'admission_application',
      record_id: RECORD,
      purpose: 'identity_document',
      revoked_at: null,
      created_at: new Date(0),
    };
    const { service, prisma } = setup({ prior });
    const res = await service.attach(OBJECT, dto, caller);
    expect(res).toMatchObject({ id: 'att-1', replayed: true });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('does not revive a revoked link when its intent is replayed', async () => {
    const prior = {
      id: 'att-1',
      object_id: OBJECT,
      record_type: 'admission_application',
      record_id: RECORD,
      purpose: 'identity_document',
      revoked_at: new Date(1),
      created_at: new Date(0),
    };
    const { service, prisma } = setup({ prior });
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_ATTACH_INTENT_CONFLICT,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects a public URL or caller bucket path as record or purpose identity (0062-R02)', async () => {
    for (const body of [
      { ...dto, record_ref: { type: 'https://evil.example/x', id: RECORD } },
      {
        ...dto,
        record_ref: {
          type: 'admission_application',
          id: 'uploads/tenant/a.pdf',
        },
      },
      { ...dto, purpose: 'uploads/tenant/a.pdf' },
      { ...dto, url: 'https://public.example/a.pdf' },
    ]) {
      const errors = await validate(
        plainToInstance(DurableProcessAttachFileDto, body),
        {
          whitelist: true,
          forbidNonWhitelisted: true,
        },
      );
      expect(errors.length).toBeGreaterThan(0);
    }
  });
});

describe('feature 15 BP-FILE-ATTACH-001 FR-006 NOT_PROVEN (server clauses proven here; the client custody criteria 0064, 0325 and 0327 need the Flutter and portal runs): concurrent identical attach intents', () => {
  const unique = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'x',
    });
  const racedRow = {
    id: 'att-raced',
    object_id: OBJECT,
    record_type: 'admission_application',
    record_id: RECORD,
    purpose: 'identity_document',
    revoked_at: null,
    created_at: new Date(0),
  };

  it.each(['grant loss', 'record withdrawal'])(
    'SEC-044 refuses a stored replay after %s',
    async (loss) => {
      const holds = jest.fn().mockResolvedValue(true);
      const record = resolver();
      const { service, prisma, tx } = setup({
        grants: { holds },
        resolvers: [record],
      });
      await expect(service.attach(OBJECT, dto, caller)).resolves.toMatchObject({
        replayed: false,
      });
      prisma.file_attachments.findFirst.mockResolvedValue(racedRow);
      if (loss === 'grant loss') holds.mockResolvedValue(false);
      else jest.mocked(record.resolve).mockResolvedValue({ live: false });
      await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
        code: ErrorCode.FILE_RECORD_NOT_FOUND,
      });
      expect(tx.file_attachments.create).toHaveBeenCalledTimes(1);
      expect(tx.audit_logs.create).toHaveBeenCalledTimes(1);
    },
  );

  it.each(['grant loss', 'record withdrawal'])(
    'SEC-044 refuses a unique-race replay after %s',
    async (loss) => {
      const holds = jest.fn().mockResolvedValue(true);
      const record = resolver();
      const { service, prisma, tx } = setup({
        grants: { holds },
        resolvers: [record],
      });
      tx.file_attachments.create.mockImplementation(async () => {
        if (loss === 'grant loss') holds.mockResolvedValue(false);
        else jest.mocked(record.resolve).mockResolvedValue({ live: false });
        throw unique();
      });
      prisma.file_attachments.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(racedRow);
      await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
        code: ErrorCode.FILE_RECORD_NOT_FOUND,
      });
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    },
  );

  it('replays the winner when the unique index rejects the loser', async () => {
    const { service, prisma, tx } = setup({});
    tx.file_attachments.create.mockRejectedValue(unique());
    prisma.file_attachments.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(racedRow);
    await expect(service.attach(OBJECT, dto, caller)).resolves.toMatchObject({
      id: 'att-raced',
      replayed: true,
    });
    expect(
      prisma.file_attachments.findFirst.mock.calls[1][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      created_by: USER,
      intent_id: INTENT,
    });
  });

  it('reports FILE_ATTACH_DUPLICATE when the unique violation has no replayable winner', async () => {
    const { service, tx } = setup({});
    tx.file_attachments.create.mockRejectedValue(unique());
    await expect(service.attach(OBJECT, dto, caller)).rejects.toMatchObject({
      code: ErrorCode.FILE_ATTACH_DUPLICATE,
    });
  });

  it('rethrows an unrelated database error unchanged', async () => {
    const { service, tx } = setup({});
    const boom = new Error('db down');
    tx.file_attachments.create.mockRejectedValue(boom);
    await expect(service.attach(OBJECT, dto, caller)).rejects.toBe(boom);
  });
});
