import { Test, TestingModule } from '@nestjs/testing';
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
    communication_templates: { findMany: jest.Mock; create: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      communication_templates: {
        findMany: jest.fn().mockResolvedValue([]),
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
});
