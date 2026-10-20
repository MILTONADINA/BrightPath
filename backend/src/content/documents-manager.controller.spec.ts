import { Test, TestingModule } from '@nestjs/testing';
import { DocumentsManagerController } from './documents-manager.controller';
import { DocumentsManagerService } from './documents-manager.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { UnauthorizedException } from '@nestjs/common';

describe('DocumentsManagerController', () => {
  let controller: DocumentsManagerController;
  const service = {
    list: jest.fn(),
    getById: jest.fn(),
    downloadUrl: jest.fn(),
    accessLogs: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DocumentsManagerController],
      providers: [{ provide: DocumentsManagerService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(DocumentsManagerController);
  });

  afterEach(() => jest.clearAllMocks());

  // R61: the read endpoints forward the caller's normalized roles (attached by
  // RolesGuard) so the service can enforce a document's access_level tier.
  const req = {
    user: { sub: 'u1' },
    userRoles: ['teacher'],
  } as unknown as AuthenticatedRequest;

  it('delegates the validated collection query with JWT scope and roles', async () => {
    const query = { page: 2, limit: 10, search: 'policy' };
    service.list.mockResolvedValue({
      items: [],
      pageInfo: { page: 2, limit: 10, total: 0, hasMore: false },
    });
    await controller.list(query, req);
    expect(service.list).toHaveBeenCalledWith('u1', ['teacher'], query);
  });

  it('delegates getById with the JWT subject, id and caller roles', async () => {
    service.getById.mockResolvedValue({ id: 'd1' });
    expect(await controller.getById('d1', req)).toEqual({ id: 'd1' });
    expect(service.getById).toHaveBeenCalledWith('u1', 'd1', ['teacher']);
  });

  it('delegates download with the caller roles', async () => {
    service.downloadUrl.mockResolvedValue({ url: 'http://x' });
    expect(await controller.download('d1', req)).toEqual({ url: 'http://x' });
    expect(service.downloadUrl).toHaveBeenCalledWith('u1', 'd1', ['teacher']);
  });

  it('delegates accessLogs with the caller roles', async () => {
    service.accessLogs.mockResolvedValue([]);
    expect(await controller.accessLogs('d1', req)).toEqual([]);
    expect(service.accessLogs).toHaveBeenCalledWith('u1', 'd1', ['teacher']);
  });

  it('delegates update with the dto + caller roles (R68 confidentiality gate)', async () => {
    service.update.mockResolvedValue({ id: 'd1' });
    const dto = { title: 'New' };
    expect(await controller.update('d1', dto, req)).toEqual({ id: 'd1' });
    expect(service.update).toHaveBeenCalledWith('u1', 'd1', dto, ['teacher']);
  });

  it('rejects with 401 and never calls the service when no JWT user is present', async () => {
    await expect(async () =>
      controller.getById('d1', {} as AuthenticatedRequest),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.getById).not.toHaveBeenCalled();
  });
});
