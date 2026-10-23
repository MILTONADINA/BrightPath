import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { LibraryResourcesController } from './library-resources.controller';
import { LibraryResourcesService } from './library-resources.service';
import { ResourceAccessLevel } from './dto/library-resources.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

describe('LibraryResourcesController', () => {
  let controller: LibraryResourcesController;
  const service = {
    list: jest.fn(),
    create: jest.fn(),
    publish: jest.fn(),
    grantPermission: jest.fn(),
    logUsage: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryResourcesController],
      providers: [{ provide: LibraryResourcesService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LibraryResourcesController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('delegates list with JWT subject and query', async () => {
    service.list.mockResolvedValue([{ id: 'res1' }]);
    const query = { resource_type: 'assessment', limit: 25 };
    await controller.list(query as any, req);
    expect(service.list).toHaveBeenCalledWith('u1', 't1', query);
  });

  it('delegates create with the dto and JWT subject', async () => {
    service.create.mockResolvedValue({ id: 'new1' });
    const dto = {
      title: 'Notes',
      resource_type: 'course_material',
      is_published: false,
    };
    await controller.create(dto as any, req);
    expect(service.create).toHaveBeenCalledWith(dto, 'u1', 't1');
  });

  it('delegates publish with JWT subject', async () => {
    service.publish.mockResolvedValue({ id: 'res1' });
    await controller.publish('res1', req);
    expect(service.publish).toHaveBeenCalledWith('res1', 'u1', 't1');
  });

  it('delegates grantPermission with the dto and JWT subject', async () => {
    service.grantPermission.mockResolvedValue({ id: 'p1' });
    const dto = {
      resource_id: 'res1',
      access_level: ResourceAccessLevel.EDIT,
    };
    await controller.grantPermission(dto as any, req);
    expect(service.grantPermission).toHaveBeenCalledWith(dto, 'u1', 't1');
  });

  it('delegates logUsage with the dto and JWT subject', async () => {
    service.logUsage.mockResolvedValue({ id: 'log1' });
    const dto = { action: 'view' };
    await controller.logUsage('res1', dto as any, req);
    expect(service.logUsage).toHaveBeenCalledWith('res1', dto, 'u1', 't1');
  });

  it('rejects with 401 and never calls the service when JWT user absent', async () => {
    await expect(async () =>
      controller.publish('res1', authenticatedRequestFixture({})),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.publish).not.toHaveBeenCalled();
  });

  it('rejects with 403 and never calls the service when the JWT carries no tenant', async () => {
    const noTenant = authenticatedRequestFixture({ user: { sub: 'u1' } });
    await expect(async () =>
      controller.publish('res1', noTenant),
    ).rejects.toThrow(ForbiddenException);
    await expect(async () =>
      controller.list({} as any, noTenant),
    ).rejects.toThrow(ForbiddenException);
    expect(service.publish).not.toHaveBeenCalled();
    expect(service.list).not.toHaveBeenCalled();
  });
});
