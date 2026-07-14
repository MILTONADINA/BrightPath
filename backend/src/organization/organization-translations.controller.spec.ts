import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationTranslationsController } from './organization-translations.controller';
import { OrganizationTranslationsWriteService } from './organization-translations-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser } from '../auth/authenticated-request.interface';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('OrganizationTranslationsController', () => {
  let controller: OrganizationTranslationsController;

  const mockService = {
    create: jest.fn(),
    update: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationTranslationsController],
      providers: [
        {
          provide: OrganizationTranslationsWriteService,
          useValue: mockService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OrganizationTranslationsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('create delegates with sub, dto and jwt tenant', () => {
    const dto = { key: 'hello', language: 'sw', value: 'jambo' };
    const rec = { id: 't1', ...dto };
    mockService.create.mockReturnValue(rec);
    expect(controller.create(user, dto)).toBe(rec);
    expect(mockService.create).toHaveBeenCalledWith('user-1', dto, 'tenant-1');
  });

  it('update delegates with sub, id, dto and jwt tenant', () => {
    const dto = { value: 'salamu' };
    const rec = { id: 't1', value: 'salamu' };
    mockService.update.mockReturnValue(rec);
    expect(controller.update(user, 't1', dto)).toBe(rec);
    expect(mockService.update).toHaveBeenCalledWith(
      'user-1',
      't1',
      dto,
      'tenant-1',
    );
  });

  it('writes are role-gated to ADMIN/OWNER/PRINCIPAL (no @SkipRoles)', () => {
    for (const handler of [
      OrganizationTranslationsController.prototype.create,
      OrganizationTranslationsController.prototype.update,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
        UserRole.ADMIN,
        UserRole.OWNER,
        UserRole.PRINCIPAL,
      ]);
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBeUndefined();
    }
  });
});
