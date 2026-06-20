import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationSettingsService } from './communication-settings.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const row = (channel: string, over: Record<string, unknown> = {}) => ({
  id: `row-${channel}`,
  tenant_id: TENANT,
  channel,
  is_enabled: false,
  provider: null,
  settings: {},
  daily_limit: 1000,
  created_at: new Date('2026-06-05T10:00:00.000Z'),
  updated_at: new Date('2026-06-05T10:00:00.000Z'),
  ...over,
});

describe('CommunicationSettingsService', () => {
  let service: CommunicationSettingsService;
  let prisma: {
    communication_settings: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      create: jest.Mock;
    };
    schools: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      communication_settings: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        update: jest.fn().mockResolvedValue(row('sms')),
        create: jest.fn().mockResolvedValue(row('sms')),
      },
      schools: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationSettingsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationSettingsService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getInstitutionLevel', () => {
    it("returns the tenant's primary-school level when set", async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        level: 'secondary',
        type: 'k12',
      });
      expect(await service.getInstitutionLevel(TENANT)).toEqual({
        institution_level: 'secondary',
      });
    });

    it('falls back to the school type when level is null', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        level: null,
        type: 'tertiary',
      });
      expect(await service.getInstitutionLevel(TENANT)).toEqual({
        institution_level: 'tertiary',
      });
    });

    it("defaults to 'k12' when the tenant has no school", async () => {
      prisma.schools.findFirst.mockResolvedValueOnce(null);
      expect(await service.getInstitutionLevel(TENANT)).toEqual({
        institution_level: 'k12',
      });
    });
  });

  it('aggregates channel rows + global meta into the superset object', async () => {
    prisma.communication_settings.findMany.mockResolvedValueOnce([
      row('sms', { is_enabled: true }),
      row('email', { is_enabled: true }),
      row('__global__', {
        settings: { require_approval: true, default_channel: 'sms' },
      }),
    ]);
    const res = await service.getSettings(TENANT);
    expect(res.sms_enabled).toBe(true);
    expect(res.enable_sms).toBe(true);
    expect(res.email_enabled).toBe(true);
    expect(res.whatsapp_enabled).toBe(false);
    expect(res.require_approval).toBe(true);
    expect(res.default_channel).toBe('sms');
    expect(res.tenant_id).toBe(TENANT);
  });

  it('returns safe defaults when no rows exist', async () => {
    const res = await service.getSettings(TENANT);
    expect(res).toMatchObject({
      sms_enabled: false,
      email_enabled: false,
      require_approval: false,
      default_channel: 'email',
      id: null,
    });
  });

  it('defaults every communications-policy flag to true when unset', async () => {
    const res = await service.getSettings(TENANT);
    expect(res).toMatchObject({
      parents_can_message_teachers: true,
      parents_can_message_principal: true,
      teachers_can_message_parents: true,
      require_mass_message_approval: true,
      allow_cross_department: true,
      principal_can_broadcast: true,
      hod_can_broadcast_department: true,
    });
  });

  it('surfaces stored policy flags (including false) from the global row', async () => {
    prisma.communication_settings.findMany.mockResolvedValueOnce([
      row('__global__', {
        settings: {
          parents_can_message_teachers: false,
          principal_can_broadcast: false,
        },
      }),
    ]);
    const res = await service.getSettings(TENANT);
    expect(res.parents_can_message_teachers).toBe(false);
    expect(res.principal_can_broadcast).toBe(false);
    // unset flags still default to true
    expect(res.allow_cross_department).toBe(true);
  });

  it('persists policy toggles into the global meta row', async () => {
    await service.saveSettings(TENANT, {
      parents_can_message_teachers: false,
      require_mass_message_approval: true,
    });
    expect(prisma.communication_settings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          channel: '__global__',
          settings: {
            parents_can_message_teachers: false,
            require_mass_message_approval: true,
          },
        }),
      }),
    );
  });

  it('creates a channel row when none exists', async () => {
    await service.saveSettings(TENANT, { enable_sms: true });
    expect(prisma.communication_settings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { tenant_id: TENANT, channel: 'sms', is_enabled: true },
      }),
    );
  });

  it('updates an existing channel row (and maps sms_enabled alias)', async () => {
    prisma.communication_settings.findFirst.mockResolvedValueOnce({
      id: 'row-sms',
    });
    await service.saveSettings(TENANT, { sms_enabled: false });
    expect(prisma.communication_settings.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'row-sms' },
        data: expect.objectContaining({ is_enabled: false }),
      }),
    );
  });

  it('merges global flags into an existing __global__ row', async () => {
    prisma.communication_settings.findFirst.mockResolvedValueOnce({
      id: 'g',
      settings: { default_channel: 'email' },
    });
    await service.saveSettings(TENANT, { require_approval: true });
    const data = prisma.communication_settings.update.mock.calls[0][0].data;
    expect(data.settings).toEqual({
      default_channel: 'email',
      require_approval: true,
    });
  });

  it('creates the __global__ row when absent', async () => {
    await service.saveSettings(TENANT, { default_channel: 'sms' });
    expect(prisma.communication_settings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          channel: '__global__',
          settings: { default_channel: 'sms' },
        }),
      }),
    );
  });
});
