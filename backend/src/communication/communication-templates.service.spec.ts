import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { CommunicationTemplatesService } from './communication-templates.service';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = 't-1';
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
    communication_templates: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      communication_templates: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'new' }),
      },
    };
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
    const res = await service.setupDefaults(TENANT, 'user-1', {
      templates: [tpl('Welcome'), tpl('Reminder')],
    });
    expect(res).toEqual({ created: 2, skipped: 0 });
    expect(prisma.communication_templates.create).toHaveBeenCalledTimes(2);
    const data = prisma.communication_templates.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      template_name: 'Welcome',
      template_type: 'onboarding',
      body_template: 'Hello {{name}}',
      is_active: true,
      created_by: 'user-1',
    });
  });

  it('skips templates whose name already exists (idempotent)', async () => {
    prisma.communication_templates.findMany.mockResolvedValueOnce([
      { template_name: 'Welcome' },
    ]);
    const res = await service.setupDefaults(TENANT, 'user-1', {
      templates: [tpl('Welcome'), tpl('Reminder')],
    });
    expect(res).toEqual({ created: 1, skipped: 1 });
    expect(prisma.communication_templates.create).toHaveBeenCalledTimes(1);
  });

  it('INV-TRUTH-004: filters requested names before deciding a default is absent', async () => {
    const stored = [
      ...Array.from({ length: 500 }, (_, i) => ({
        template_name: `Unrelated ${i}`,
      })),
      { template_name: 'Welcome' },
    ];
    prisma.communication_templates.findMany.mockImplementationOnce(
      async (args) => {
        const names = args.where.template_name?.in as string[] | undefined;
        let selected = names
          ? stored.filter((item) => names.includes(item.template_name))
          : stored;
        if (args.distinct?.includes('template_name')) {
          selected = [
            ...new Map(
              selected.map((item) => [item.template_name, item]),
            ).values(),
          ];
        }
        return args.take ? selected.slice(0, args.take) : selected;
      },
    );

    const result = await service.setupDefaults(TENANT, 'user-1', {
      templates: [tpl('Welcome')],
    });

    expect(result).toEqual({ created: 0, skipped: 1 });
    expect(prisma.communication_templates.create).not.toHaveBeenCalled();
  });

  it('falls back to a null creator when userId is empty', async () => {
    await service.setupDefaults(TENANT, '', { templates: [tpl('Welcome')] });
    expect(
      prisma.communication_templates.create.mock.calls[0][0].data.created_by,
    ).toBeNull();
  });

  it('honours an explicit is_active=false', async () => {
    await service.setupDefaults(TENANT, 'u', {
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
      const created = await service.create(TENANT, 'user-9', body);
      expect(created).toEqual({ id: 'new' });
      // duplicate check is scoped to the caller tenant
      expect(prisma.communication_templates.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: TENANT, template_name: 'Fee Reminder' },
        select: { id: true },
      });
      const data = prisma.communication_templates.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: TENANT,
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
      await expect(service.create(TENANT, 'user-9', body)).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.communication_templates.create).not.toHaveBeenCalled();
    });

    it('defaults variables/flags and null creator when omitted', async () => {
      await service.create(TENANT, '', {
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
    });
  });
});
