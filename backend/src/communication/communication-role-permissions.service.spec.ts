import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const row = (over: Record<string, unknown> = {}) => ({
  id: 'p-1',
  tenant_id: TENANT,
  role: 'teacher',
  channel: 'email',
  can_send: true,
  can_broadcast: false,
  requires_approval: false,
  daily_limit: null,
  created_at: new Date('2026-06-05T10:00:00.000Z'),
  updated_at: new Date('2026-06-05T10:00:00.000Z'),
  ...over,
});
const p2034 = () =>
  new Prisma.PrismaClientKnownRequestError('serialization failure', {
    code: 'P2034',
    clientVersion: 'test',
  });

describe('CommunicationRolePermissionsService', () => {
  let service: CommunicationRolePermissionsService;
  let prisma: {
    $transaction: jest.Mock;
    communication_role_permissions: { findMany: jest.Mock };
  };
  let tx: {
    communication_role_permissions: {
      findMany: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
    $queryRaw: jest.Mock;
    audit_logs: { create: jest.Mock };
  };

  beforeEach(async () => {
    tx = {
      communication_role_permissions: {
        findMany: jest.fn().mockResolvedValue([row()]),
        update: jest.fn().mockResolvedValue(row({ can_broadcast: true })),
        create: jest.fn().mockResolvedValue(row()),
      },
      // tenancy-lifecycle FR-003: a role permission change bumps the tenant
      // authority generation and audits the bump in the same transaction.
      $queryRaw: jest.fn().mockResolvedValue([{ generation: BigInt(2) }]),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    prisma = {
      $transaction: jest.fn(),
      communication_role_permissions: {
        findMany: jest.fn().mockResolvedValue([row()]),
      },
    };
    prisma.$transaction.mockImplementation(
      (operation: (client: typeof tx) => Promise<unknown>) => operation(tx),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationRolePermissionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationRolePermissionsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('lists tenant permissions with ISO timestamps', async () => {
    const res = await service.list(TENANT);
    expect(
      prisma.communication_role_permissions.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
    });
    expect(res[0].created_at).toBe('2026-06-05T10:00:00.000Z');
  });

  it('maps null timestamps to null', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValueOnce([
      row({ created_at: null, updated_at: null }),
    ]);
    const res = await service.list(TENANT);
    expect(res[0].created_at).toBeNull();
    expect(res[0].updated_at).toBeNull();
  });

  it('returns only a minimal caller-role projection and filters unrelated catalogue rows defensively', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValueOnce([
      row({
        id: 'teacher-policy',
        role: 'teacher',
        daily_limit: 2,
      }),
      row({
        id: 'admin-policy',
        role: 'admin',
        channel: 'sms',
        daily_limit: 999,
      }),
    ]);

    const result = await service.listOperational(TENANT, ['teacher']);

    expect(
      prisma.communication_role_permissions.findMany.mock.calls[0][0],
    ).toEqual({
      where: { tenant_id: TENANT },
      select: {
        role: true,
        channel: true,
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
      },
    });
    expect(result).toEqual([
      {
        role: 'teacher',
        channel: 'email',
        can_send: true,
        can_broadcast: false,
        requires_approval: false,
      },
    ]);
    expect(Object.keys(result[0]).sort()).toEqual([
      'can_broadcast',
      'can_send',
      'channel',
      'requires_approval',
      'role',
    ]);
  });

  it('normalizes aliases on both sides and combines alias rows with the guard any-grant semantics', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValueOnce([
      row({
        role: 'school_admin',
        channel: ' SMS ',
        can_send: true,
        requires_approval: true,
      }),
      row({
        role: 'admin',
        channel: 'sms',
        can_send: false,
        can_broadcast: true,
        requires_approval: false,
      }),
      row({ role: 'headmaster', channel: 'email' }),
    ]);

    await expect(service.listOperational(TENANT, ['ADMIN'])).resolves.toEqual([
      {
        role: 'admin',
        channel: 'sms',
        can_send: true,
        can_broadcast: true,
        requires_approval: true,
      },
    ]);
  });

  it('preserves every genuine caller role while excluding all other tenant roles', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValueOnce([
      row({ role: 'teacher', channel: 'sms' }),
      row({ role: 'hod', channel: 'email', can_broadcast: true }),
      row({ role: 'admin', channel: 'whatsapp' }),
    ]);

    const result = await service.listOperational(TENANT, ['teacher', 'hod']);
    expect(result.map(({ role, channel }) => `${role}:${channel}`)).toEqual([
      'hod:email',
      'teacher:sms',
    ]);
  });

  it('does not project a teacher deny onto an assigned class_teacher with no policy row', async () => {
    prisma.communication_role_permissions.findMany.mockResolvedValueOnce([
      row({ role: 'teacher', channel: 'in_app', can_send: false }),
    ]);

    await expect(
      service.listOperational(TENANT, ['class_teacher']),
    ).resolves.toEqual([]);
  });

  it.each([
    ['missing tenant', '', ['teacher']],
    ['missing roles', TENANT, []],
    ['invalid roles', TENANT, ['teacher', 'not-a-role']],
    ['non-sender roles', TENANT, ['student']],
  ])('fails closed on %s', async (_label, tenantId, roles) => {
    await expect(service.listOperational(tenantId, roles)).rejects.toThrow(
      ForbiddenException,
    );
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
  });

  it('persists an explicit daily_limit on create', async () => {
    await service.upsert(TENANT, { role: 'hod', daily_limit: 25 });
    expect(
      tx.communication_role_permissions.create.mock.calls[0][0].data
        .daily_limit,
    ).toBe(25);
  });

  it('creates a new permission (channel defaults to email)', async () => {
    tx.communication_role_permissions.findMany.mockResolvedValueOnce([]);
    await service.upsert(TENANT, { role: 'teacher', can_send: true });
    const data = tx.communication_role_permissions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      role: 'teacher',
      channel: 'email',
      can_send: true,
    });
  });

  it('uses the shared canonical channel for permission lookup and persistence', async () => {
    await service.upsert(TENANT, {
      role: 'teacher',
      channel: ' SmS ',
      can_send: false,
    });

    expect(tx.communication_role_permissions.findMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT },
      orderBy: { id: 'asc' },
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'Serializable',
    });
    expect(
      prisma.communication_role_permissions.findMany,
    ).not.toHaveBeenCalled();
    expect(
      tx.communication_role_permissions.findMany.mock.invocationCallOrder[0],
    ).toBeLessThan(
      tx.communication_role_permissions.create.mock.invocationCallOrder[0],
    );
    expect(
      tx.communication_role_permissions.create.mock.calls[0][0].data.channel,
    ).toBe('sms');
  });

  it('rejects a channel that is empty after canonicalization', async () => {
    await expect(
      service.upsert(TENANT, { role: 'teacher', channel: '   ' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.communication_role_permissions.findMany).not.toHaveBeenCalled();
    expect(tx.communication_role_permissions.create).not.toHaveBeenCalled();
  });

  it('upserts existing without clobbering omitted flags', async () => {
    await service.upsert(TENANT, { role: 'teacher', can_broadcast: true });
    const data = tx.communication_role_permissions.update.mock.calls[0][0].data;
    expect(data.can_broadcast).toBe(true);
    expect('can_send' in data).toBe(false); // omitted → untouched
  });

  it('updates every legacy-equivalent role/channel row so an older grant cannot survive', async () => {
    tx.communication_role_permissions.findMany.mockResolvedValueOnce([
      row({ id: 'legacy', role: ' SCHOOL_ADMIN ', channel: ' SmS ' }),
      row({ id: 'canonical', role: 'admin', channel: 'sms' }),
      row({ id: 'other-channel', role: 'admin', channel: 'email' }),
    ]);
    tx.communication_role_permissions.update.mockImplementation(
      ({ where, data }: { where: { id: string }; data: object }) =>
        Promise.resolve(
          row({
            id: where.id,
            tenant_id: 'other-tenant',
            role: ' SCHOOL_ADMIN ',
            channel: ' SmS ',
            ...data,
          }),
        ),
    );

    const result = await service.upsert(TENANT, {
      role: 'school_admin',
      channel: ' SMS ',
      can_send: false,
    });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(
      tx.communication_role_permissions.update.mock.calls.map(
        ([call]) => call.where.id,
      ),
    ).toEqual(['legacy', 'canonical']);
    expect(tx.communication_role_permissions.update).toHaveBeenCalledWith({
      where: { id: 'legacy', tenant_id: TENANT },
      data: expect.objectContaining({ can_send: false }),
    });
    expect(result).toMatchObject({
      tenant_id: TENANT,
      role: 'admin',
      channel: 'sms',
    });
    expect(tx.communication_role_permissions.create).not.toHaveBeenCalled();
  });

  it('binds the tenant on an adversarial candidate ID and fails closed when it belongs elsewhere', async () => {
    tx.communication_role_permissions.findMany.mockResolvedValueOnce([
      row({ id: 'other-tenant-policy' }),
    ]);
    tx.communication_role_permissions.update.mockRejectedValueOnce(
      new Error('Record to update not found'),
    );

    await expect(
      service.upsert(TENANT, { role: 'teacher', can_send: false }),
    ).rejects.toThrow('Record to update not found');
    expect(tx.communication_role_permissions.update).toHaveBeenCalledWith({
      where: { id: 'other-tenant-policy', tenant_id: TENANT },
      data: expect.objectContaining({ can_send: false }),
    });
    expect(tx.communication_role_permissions.create).not.toHaveBeenCalled();
  });

  it('replays the complete callback after one Serializable P2034', async () => {
    let attempts = 0;
    prisma.$transaction.mockImplementation(
      async (operation: (client: typeof tx) => Promise<unknown>) => {
        const result = await operation(tx);
        if (attempts++ === 0) throw p2034();
        return result;
      },
    );

    await expect(
      service.upsert(TENANT, { role: 'teacher', can_send: false }),
    ).resolves.toBeDefined();
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(tx.communication_role_permissions.findMany).toHaveBeenCalledTimes(2);
    expect(tx.communication_role_permissions.update).toHaveBeenCalledTimes(2);
  });

  it('maps persistent Serializable contention to a retryable conflict', async () => {
    prisma.$transaction.mockRejectedValue(p2034());

    await expect(
      service.upsert(TENANT, { role: 'teacher', can_send: false }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).toHaveBeenCalledTimes(3);
    expect(tx.communication_role_permissions.findMany).not.toHaveBeenCalled();
  });
});
