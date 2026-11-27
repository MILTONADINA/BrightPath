import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { CommunicationTemplatesService } from './communication-templates.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
const SCHOOL = 'school-a';
const tpl = (name: string) => ({
  name,
  category: 'onboarding',
  subject: 'Hi',
  body: 'Hello {{name}}',
  channel: ['email'],
  variables: ['name'],
});

describe('CommunicationTemplatesService', () => {
  let service: CommunicationTemplatesService;
  let prisma: {
    $queryRaw: jest.Mock;
    $executeRaw: jest.Mock;
    $transaction: jest.Mock;
    communication_templates: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      $queryRaw: jest.fn().mockResolvedValue([{ locked: true }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(),
      communication_templates: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'new' }),
      },
    };
    prisma.$transaction.mockImplementation((fn) => fn(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CommunicationTemplatesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(CommunicationTemplatesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('creates all templates when none exist', async () => {
    const res = await service.setupDefaults(TENANT, 'user-1', SCHOOL, {
      templates: [tpl('Welcome'), tpl('Reminder')],
    });
    expect(res).toEqual({ created: 2, skipped: 0 });
    expect(prisma.communication_templates.create).toHaveBeenCalledTimes(2);
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(2);
    const data = prisma.communication_templates.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      template_name: 'Welcome',
      template_type: 'onboarding',
      body_template: 'Hello {{name}}',
      is_active: true,
      created_by: 'user-1',
    });
  });

  it('skips templates whose name already exists (idempotent)', async () => {
    prisma.communication_templates.findFirst
      .mockResolvedValueOnce({ id: 'welcome' })
      .mockResolvedValueOnce(null);
    const res = await service.setupDefaults(TENANT, 'user-1', SCHOOL, {
      templates: [tpl('Welcome'), tpl('Reminder')],
    });
    expect(res).toEqual({ created: 1, skipped: 1 });
    expect(prisma.communication_templates.create).toHaveBeenCalledTimes(1);
  });

  it('queries the exact tenant/name after taking the natural-key lock', async () => {
    prisma.communication_templates.findFirst.mockResolvedValueOnce({
      id: 'welcome',
    });

    const result = await service.setupDefaults(TENANT, 'user-1', SCHOOL, {
      templates: [tpl('Welcome')],
    });

    expect(result).toEqual({ created: 0, skipped: 1 });
    expect(prisma.communication_templates.create).not.toHaveBeenCalled();
    expect(prisma.communication_templates.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        template_name: 'Welcome',
      },
      select: { id: true },
    });
  });

  it('falls back to a null creator when userId is empty', async () => {
    await service.setupDefaults(TENANT, '', SCHOOL, {
      templates: [tpl('Welcome')],
    });
    expect(
      prisma.communication_templates.create.mock.calls[0][0].data.created_by,
    ).toBeNull();
  });

  it('honours an explicit is_active=false', async () => {
    await service.setupDefaults(TENANT, 'u', SCHOOL, {
      templates: [{ ...tpl('Welcome'), is_active: false }],
    });
    expect(
      prisma.communication_templates.create.mock.calls[0][0].data.is_active,
    ).toBe(false);
  });

  describe('create', () => {
    const body = {
      template_name: 'Fee Reminder',
      template_type: 'reminder',
      subject_template: 'Fees due',
      body_template: 'Hello {{name}}, your fees are due',
      variables: ['name'],
      default_channels: ['email', 'sms'],
      requires_approval: true,
      is_active: true,
    };

    it('creates a tenant-scoped template with JWT tenant + creator', async () => {
      const created = await service.create(TENANT, 'user-9', SCHOOL, body);
      expect(created).toEqual({ id: 'new' });
      // duplicate check is scoped to the caller tenant
      expect(prisma.communication_templates.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          template_name: 'Fee Reminder',
        },
        select: { id: true },
      });
      const data = prisma.communication_templates.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        template_name: 'Fee Reminder',
        template_type: 'reminder',
        subject_template: 'Fees due',
        body_template: 'Hello {{name}}, your fees are due',
        default_channels: ['email', 'sms'],
        requires_approval: true,
        is_active: true,
        created_by: 'user-9',
      });
    });

    it('rejects a duplicate template name in the tenant (no insert)', async () => {
      prisma.communication_templates.findFirst.mockResolvedValueOnce({
        id: 'existing',
      });
      await expect(
        service.create(TENANT, 'user-9', SCHOOL, body),
      ).rejects.toThrow(ConflictException);
      expect(prisma.communication_templates.create).not.toHaveBeenCalled();
    });

    it('defaults variables/flags and null creator when omitted', async () => {
      await service.create(TENANT, '', null, {
        template_name: 'Bare',
        template_type: 'general',
        body_template: 'hi',
        default_channels: ['email'],
      });
      const data = prisma.communication_templates.create.mock.calls[0][0].data;
      expect(data.variables).toEqual([]);
      expect(data.subject_template).toBeNull();
      expect(data.requires_approval).toBe(false);
      expect(data.is_active).toBe(true);
      expect(data.created_by).toBeNull();
      expect(data.organization_id).toBeNull();
    });
  });
});
