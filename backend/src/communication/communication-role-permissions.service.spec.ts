import { Test, TestingModule } from '@nestjs/testing';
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

describe('CommunicationRolePermissionsService', () => {
  let service: CommunicationRolePermissionsService;
  let prisma: {
    communication_role_permissions: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      communication_role_permissions: {
        findMany: jest.fn().mockResolvedValue([row()]),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue(row({ can_broadcast: true })),
        create: jest.fn().mockResolvedValue(row()),
      },
    };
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

  it('persists an explicit daily_limit on create', async () => {
    await service.upsert(TENANT, { role: 'hod', daily_limit: 25 });
    expect(
      prisma.communication_role_permissions.create.mock.calls[0][0].data
        .daily_limit,
    ).toBe(25);
  });

  it('creates a new permission (channel defaults to email)', async () => {
    await service.upsert(TENANT, { role: 'teacher', can_send: true });
    const data =
      prisma.communication_role_permissions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      role: 'teacher',
      channel: 'email',
      can_send: true,
    });
  });

  it('upserts existing without clobbering omitted flags', async () => {
    prisma.communication_role_permissions.findFirst.mockResolvedValueOnce({
      id: 'p-1',
    });
    await service.upsert(TENANT, { role: 'teacher', can_broadcast: true });
    const data =
      prisma.communication_role_permissions.update.mock.calls[0][0].data;
    expect(data.can_broadcast).toBe(true);
    expect('can_send' in data).toBe(false); // omitted → untouched
  });
});
