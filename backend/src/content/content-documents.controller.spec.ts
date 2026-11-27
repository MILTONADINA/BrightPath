import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { ContentDocumentsController } from './content-documents.controller';
import { ContentDocumentsService } from './content-documents.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { UnauthorizedException } from '@nestjs/common';

describe('ContentDocumentsController', () => {
  let controller: ContentDocumentsController;
  const service = { remove: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ContentDocumentsController],
      providers: [{ provide: ContentDocumentsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ContentDocumentsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates delete using the JWT subject + roles (R68 confidentiality gate)', async () => {
    service.remove.mockResolvedValue({ id: 'd1', deleted: true });
    const req: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      userRoles: ['hod'],
      organizationScope: { tenantWide: false, organizationIds: ['org-a'] },
    };

    const result = await controller.remove('d1', req);

    expect(service.remove).toHaveBeenCalledWith('d1', 'u1', ['hod'], {
      tenantWide: false,
      organizationIds: ['org-a'],
    });
    expect(result).toEqual({ id: 'd1', deleted: true });
  });

  it('rejects with 401 and never calls the service when no JWT user is present', async () => {
    await expect(async () =>
      controller.remove('d1', authenticatedRequestFixture({})),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.remove).not.toHaveBeenCalled();
  });
});
