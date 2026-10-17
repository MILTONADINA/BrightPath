import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationTemplatesReadController } from './communication-templates-read.controller';
import { CommunicationTemplatesReadService } from './communication-templates-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { COMM_SENDER_ROLES } from './comm-admin.access';

describe('CommunicationTemplatesReadController', () => {
  let controller: CommunicationTemplatesReadController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = { list: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationTemplatesReadController],
      providers: [
        { provide: CommunicationTemplatesReadService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationTemplatesReadController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('gates the template list to composer roles (not @SkipRoles)', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      CommunicationTemplatesReadController,
    );
    expect(roles).toEqual(COMM_SENDER_ROLES);
    // Templates config must not be open to every authenticated role.
    expect(
      Reflect.getMetadata(SKIP_ROLES_KEY, CommunicationTemplatesReadController),
    ).toBeUndefined();
    for (const nonStaff of ['student', 'parent', 'nurse', 'security']) {
      expect(roles).not.toContain(nonStaff);
    }
  });

  it('forwards the caller sub to the service', async () => {
    service.list.mockResolvedValue([{ id: 'tpl-1' }]);
    const scope = { tenantWide: false, organizationIds: ['school-a'] };
    const req = {
      user: { sub: 'u-1', tenant_id: 't-1' },
      organizationScope: scope,
    };
    const query = { page: 2, limit: 10 };
    const res = await controller.list(req as never, query);
    expect(service.list).toHaveBeenCalledWith('u-1', query, 't-1', scope);
    expect(res).toEqual([{ id: 'tpl-1' }]);
  });
});
