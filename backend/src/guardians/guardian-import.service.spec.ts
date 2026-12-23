import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { GuardianImportService } from './guardian-import.service';
import { ImportGuardianLinkDto } from './dto/import-guardian-link.dto';
import { assertInviterCanGrant } from '../onboarding/invitation-role-ceiling';
import { creationFromInviteFixture } from '../common/provisioning-receipt.spec-helper';

jest.mock('../onboarding/invitation-role-ceiling', () => ({
  assertInviterCanGrant: jest.fn().mockResolvedValue(undefined),
}));

const dto: ImportGuardianLinkDto = {
  email: ' Guardian@Example.Test ',
  first_name: 'Amina',
  last_name: 'Diallo',
  phone: '+254700000001',
  admission_number: 'adm-1',
  relationship: 'mother',
};

function sqlText(value: unknown): string {
  const sql = value as { strings?: readonly string[] };
  return sql.strings?.join(' ') ?? String(value);
}

function harness(
  options: {
    students?: Array<{ id: string; organization_id: string } | null>;
    locked?: Array<Array<{ id: string; organization_id: string }>>;
    guardians?: Array<{ id: string; user_id: string | null }>;
    profiles?: Array<{ id: string }>;
    publicUser?: { id: string } | null;
  } = {},
) {
  const students = [
    ...(options.students ?? [{ id: 'student-1', organization_id: 'org-1' }]),
  ];
  const locked = [
    ...(options.locked ?? [[{ id: 'student-1', organization_id: 'org-1' }]]),
  ];
  const querySql: string[] = [];
  const sagaUpdate = jest.fn().mockResolvedValue({ count: 1 });
  const tx: any = {
    security_audit_events: { updateMany: sagaUpdate },
    $executeRaw: jest.fn(async (sql) => {
      querySql.push(sqlText(sql));
      return 1;
    }),
    $queryRaw: jest.fn(async (sql) => {
      const text = sqlText(sql);
      querySql.push(text);
      return text.includes('FROM public.students')
        ? (locked.shift() ?? [])
        : [];
    }),
    guardians: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          options.guardians ?? [{ id: 'guardian-1', user_id: 'parent-1' }],
        ),
      findFirst: jest.fn().mockResolvedValue(null),
      update: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'guardian-new' }),
    },
    profiles: {
      findMany: jest
        .fn()
        .mockResolvedValue(options.profiles ?? [{ id: 'parent-1' }]),
      create: jest.fn(),
    },
    public_users: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          options.publicUser === undefined
            ? { id: 'parent-1' }
            : options.publicUser,
        ),
      create: jest.fn(),
    },
    user_roles: { upsert: jest.fn().mockResolvedValue({}) },
    student_guardians: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      upsert: jest.fn(async ({ create }) => ({
        id: `link-${create.student_id}`,
      })),
    },
  };
  const prisma: any = {
    profiles: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: { findUnique: jest.fn().mockResolvedValue(null) },
    students: { findFirst: jest.fn(async () => students.shift() ?? null) },
    security_audit_events: {
      create: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn().mockResolvedValue({ id: 'held-claim' }),
      updateMany: sagaUpdate,
    },
    $transaction: jest.fn(async (work) => work(tx)),
  };
  const inviteUserByEmail = jest.fn(
    async (email: string, options: { data: Record<string, unknown> }) => ({
      data: {
        user: {
          id: 'parent-new',
          email,
          created_at: new Date().toISOString(),
          user_metadata: options.data,
        },
      },
      error: null,
    }),
  );
  const deleteUser = jest.fn().mockResolvedValue({ error: null });
  const listUsers = jest.fn().mockResolvedValue({
    data: { users: [], nextPage: null },
    error: null,
  });
  const createUser = creationFromInviteFixture(inviteUserByEmail);
  const supabase: any = {
    auth: {
      admin: {
        inviteUserByEmail,
        createUser,
        deleteUser,
        listUsers,
      },
    },
  };
  return {
    service: new GuardianImportService(prisma, supabase),
    createUser,
    prisma,
    tx,
    querySql,
    inviteUserByEmail,
    deleteUser,
    listUsers,
  };
}

describe('GuardianImportService canonical atomic import', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.FRONTEND_URL = 'https://portal.example.test';
  });

  it('refuses with no portal address: nothing is sent or written', async () => {
    delete process.env.FRONTEND_URL;
    const h = harness();

    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).rejects.toMatchObject({
      status: 503,
      response: { code: 'FRONTEND_NOT_CONFIGURED' },
    });
    expect(h.prisma.security_audit_events.create).not.toHaveBeenCalled();
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it('reuses one normalized guardian identity for distinct children', async () => {
    const h = harness({
      students: [
        { id: 'student-1', organization_id: 'org-1' },
        { id: 'student-2', organization_id: 'org-1' },
      ],
      locked: [
        [{ id: 'student-1', organization_id: 'org-1' }],
        [{ id: 'student-2', organization_id: 'org-1' }],
      ],
    });

    await h.service.importLink(dto, 'admin-1', 'tenant-1');
    await h.service.importLink(
      { ...dto, admission_number: 'ADM-2' },
      'admin-1',
      'tenant-1',
    );

    expect(h.inviteUserByEmail).not.toHaveBeenCalled();
    expect(h.tx.student_guardians.upsert).toHaveBeenCalledTimes(2);
    expect(
      h.tx.student_guardians.upsert.mock.calls.map(
        ([arg]: any[]) => arg.create.student_id,
      ),
    ).toEqual(['student-1', 'student-2']);
    expect(
      h.querySql.filter((sql) => sql.includes('pg_advisory_xact_lock')),
    ).toHaveLength(2);
    const lockCalls = (m: jest.Mock) =>
      m.mock.calls.filter(([sql]) =>
        sqlText(sql).includes('pg_advisory_xact_lock'),
      );
    expect(lockCalls(h.tx.$executeRaw)).toHaveLength(2);
    expect(lockCalls(h.tx.$queryRaw)).toHaveLength(0);
    expect(
      h.querySql.filter((sql) => sql.includes('deleted_at IS NULL')),
    ).toHaveLength(2);
    expect(
      h.tx.security_audit_events.updateMany.mock.calls.map(
        ([arg]: any[]) => arg.data.metadata.auth_user_id,
      ),
    ).toEqual(['parent-1', 'parent-1']);
  });

  it('provisions at most one fresh identity under the normalized-key lock', async () => {
    const h = harness({ guardians: [], profiles: [] });
    await h.service.importLink(dto, 'admin-1', 'tenant-1');

    expect(h.inviteUserByEmail).toHaveBeenCalledTimes(1);
    expect(h.inviteUserByEmail).toHaveBeenCalledWith(
      'guardian@example.test',
      expect.objectContaining({
        data: expect.objectContaining({ role: 'parent' }),
      }),
    );
    expect(h.tx.profiles.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ id: 'parent-new' }),
      }),
    );
    expect(h.tx.guardians.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ user_id: 'parent-new' }),
      }),
    );
  });

  it('refuses a child deleted before the link-time row lock', async () => {
    const h = harness({ locked: [[]] });
    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.inviteUserByEmail).not.toHaveBeenCalled();
    expect(h.tx.student_guardians.upsert).not.toHaveBeenCalled();
  });

  it('compensates Auth when a post-invite database write fails', async () => {
    const h = harness({ guardians: [], profiles: [] });
    h.tx.profiles.create.mockRejectedValueOnce(
      new Error('database unavailable'),
    );

    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).rejects.toThrow('database unavailable');
    expect(h.deleteUser).toHaveBeenCalledWith('parent-new');
  });

  it('compensates from auth_created when the domain transaction rolls back at commit', async () => {
    const h = harness({ guardians: [], profiles: [] });
    h.prisma.$transaction.mockImplementationOnce(async (work: any) => {
      await work(h.tx);
      throw new Error('transaction commit rolled back');
    });

    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).rejects.toThrow('transaction commit rolled back');
    const cleanup = h.tx.security_audit_events.updateMany.mock.calls
      .map(([arg]: any[]) => arg)
      .find((arg: any) => arg.data.metadata.stage === 'cleanup_pending');
    expect(cleanup.where.AND).toContainEqual({
      metadata: { path: ['stage'], equals: 'auth_created' },
    });
    expect(h.deleteUser).toHaveBeenCalledWith('parent-new');
  });

  it('authorizes the exact child organization before opening a transaction', async () => {
    const h = harness();
    await h.service.importLink(dto, 'admin-1', 'tenant-1');
    expect(assertInviterCanGrant).toHaveBeenCalledWith(
      h.prisma,
      'tenant-1',
      'admin-1',
      'parent',
      'org-1',
      ['admin', 'principal'],
    );
  });

  it('rejects missing authenticated context before reading a student', async () => {
    const h = harness();
    await expect(
      h.service.importLink(dto, '', 'tenant-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(h.prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('rejects a missing active student before authorization or saga effects', async () => {
    const h = harness({ students: [null] });
    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(assertInviterCanGrant).not.toHaveBeenCalled();
    expect(h.prisma.security_audit_events.create).not.toHaveBeenCalled();
  });

  it('replays a completed operation without opening another transaction', async () => {
    const h = harness({
      students: [
        { id: 'student-1', organization_id: 'org-1' },
        { id: 'student-1', organization_id: 'org-1' },
      ],
    });
    await h.service.importLink(dto, 'admin-1', 'tenant-1', 'operation-replay');
    const inserted =
      h.prisma.security_audit_events.create.mock.calls[0][0].data;
    const completedMetadata =
      h.tx.security_audit_events.updateMany.mock.calls.at(-1)[0].data.metadata;
    expect(completedMetadata).toEqual(
      expect.objectContaining({
        stage: 'completed',
        auth_user_id: 'parent-1',
      }),
    );
    h.prisma.security_audit_events.create.mockRejectedValueOnce(
      new Error('duplicate'),
    );
    h.prisma.security_audit_events.findFirst.mockResolvedValueOnce({
      resolved: true,
      metadata: completedMetadata,
    });

    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1', 'operation-replay'),
    ).resolves.toEqual({
      provisioning_status: 'completed',
      reconciliation_id: inserted.id,
    });
    expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('keeps an unresolved create response typed without compensating unknown Auth', async () => {
    const h = harness({ guardians: [], profiles: [] });
    h.createUser.mockRejectedValueOnce(new Error('response lost'));

    const error = await h.service
      .importLink(dto, 'admin-1', 'tenant-1')
      .catch((caught: unknown) => caught);

    expect(error.getStatus()).toBe(202);
    expect(error.getResponse()).toEqual(
      expect.objectContaining({
        code: 'PROVISIONING_RECONCILIATION_REQUIRED',
        reconciliation_id: expect.any(String),
        stage: 'auth_indeterminate',
      }),
    );
    expect(h.deleteUser).not.toHaveBeenCalled();
  });

  it('commits receipted Auth with a pending setup outbox identity', async () => {
    const h = harness({ guardians: [], profiles: [] });
    h.inviteUserByEmail.mockRejectedValueOnce(new Error('response lost'));
    h.listUsers.mockImplementationOnce(() => {
      const marker =
        h.inviteUserByEmail.mock.calls[0][1].data.provisioning_attempt_id;
      return Promise.resolve({
        data: {
          users: [
            {
              id: 'parent-recovered',
              email: 'guardian@example.test',
              created_at: new Date().toISOString(),
              user_metadata: { provisioning_attempt_id: marker },
            },
          ],
          nextPage: null,
        },
        error: null,
      });
    });

    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).resolves.toEqual(
      expect.objectContaining({
        provisioning_status: 'pending_reconciliation',
        reconciliation_id: expect.any(String),
      }),
    );
    expect(h.deleteUser).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'ambiguous',
      options: {
        guardians: [
          { id: 'guardian-1', user_id: 'parent-1' },
          { id: 'guardian-2', user_id: 'parent-2' },
        ],
      },
      message: 'Guardian identity is ambiguous',
    },
    {
      name: 'inconsistent',
      options: {
        guardians: [{ id: 'guardian-1', user_id: 'parent-1' }],
        profiles: [{ id: 'parent-2' }],
      },
      message: 'Guardian identity is inconsistent',
    },
    {
      name: 'incomplete',
      options: {
        guardians: [{ id: 'guardian-1', user_id: 'parent-1' }],
        profiles: [{ id: 'parent-1' }],
        publicUser: null,
      },
      message: 'Guardian identity is incomplete',
    },
  ])('rejects a $name existing identity', async ({ options, message }) => {
    const h = harness(options);
    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).rejects.toThrow(message);
    expect(h.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it('attaches a fresh identity to an unowned guardian row', async () => {
    const h = harness({ guardians: [], profiles: [] });
    h.tx.guardians.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: 'guardian-unowned' }]);
    await h.service.importLink(dto, 'admin-1', 'tenant-1');
    expect(h.tx.guardians.update).toHaveBeenCalledWith({
      where: { id: 'guardian-unowned', tenant_id: 'tenant-1' },
      data: { user_id: 'parent-new', updated_at: expect.any(Date) },
    });
    expect(h.tx.guardians.create).not.toHaveBeenCalled();
  });

  it('refuses a student organization change under the row lock', async () => {
    const h = harness({
      locked: [[{ id: 'student-1', organization_id: 'org-changed' }]],
    });
    await expect(
      h.service.importLink(dto, 'admin-1', 'tenant-1'),
    ).rejects.toThrow('Student organization changed');
    expect(h.inviteUserByEmail).not.toHaveBeenCalled();
  });
});
