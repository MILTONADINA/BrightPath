import { Test, TestingModule } from '@nestjs/testing';
import { StorageController } from './storage.controller';
import { StorageService } from './storage.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('StorageController', () => {
  let controller: StorageController;
  const service = {
    createSignedUrl: jest
      .fn()
      .mockResolvedValue({ signedUrl: 'https://cdn/signed?token=abc' }),
  };
  const req = { user: { sub: 'user-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StorageController],
      providers: [{ provide: StorageService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(StorageController);
  });

  afterEach(() => jest.clearAllMocks());

  it('createSignedUrl delegates with caller sub + dto', async () => {
    const dto = {
      bucket: 'shared-resources',
      path: 'tenant/a.pdf',
      expiresIn: 300,
    };
    const res = await controller.createSignedUrl(dto, req);
    expect(service.createSignedUrl).toHaveBeenCalledWith('user-1', dto);
    expect(res).toEqual({ signedUrl: 'https://cdn/signed?token=abc' });
  });
});
