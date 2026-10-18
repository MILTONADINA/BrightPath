import { Test, TestingModule } from '@nestjs/testing';
import { OrganizationBillingWriteController } from './organization-billing-write.controller';
import { OrganizationBillingWriteService } from './organization-billing-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthUser } from '../auth/authenticated-request.interface';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SKIP_SUBSCRIPTION_KEY } from '../common/decorators/skip-subscription.decorator';

describe('OrganizationBillingWriteController', () => {
  let controller: OrganizationBillingWriteController;

  const mockService = {
    createPaymentMethod: jest.fn(),
    invoiceDownloadUrl: jest.fn(),
  };

  const user: AuthUser = { sub: 'user-1', tenant_id: 'tenant-1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrganizationBillingWriteController],
      providers: [
        { provide: OrganizationBillingWriteService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OrganizationBillingWriteController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('createPaymentMethod delegates with sub, dto and jwt tenant', () => {
    const dto: CreatePaymentMethodDto = { type: 'card', last_four: '4242' };
    const created = { id: 'pm1' };
    mockService.createPaymentMethod.mockReturnValue(created);
    expect(controller.createPaymentMethod(user, dto)).toBe(created);
    expect(mockService.createPaymentMethod).toHaveBeenCalledWith(
      'user-1',
      dto,
      'tenant-1',
    );
  });

  it('downloadInvoice delegates with sub, invoice id and jwt tenant', () => {
    const result = { url: 'data:application/pdf;base64,AAA' };
    mockService.invoiceDownloadUrl.mockReturnValue(result);
    expect(controller.downloadInvoice(user, 'inv-1')).toBe(result);
    expect(mockService.invoiceDownloadUrl).toHaveBeenCalledWith(
      'user-1',
      'inv-1',
      'tenant-1',
    );
  });

  it('keeps invoice download reachable during subscription recovery', () => {
    expect(
      Reflect.getMetadata(
        SKIP_SUBSCRIPTION_KEY,
        OrganizationBillingWriteController.prototype.downloadInvoice,
      ),
    ).toBe(true);
  });

  it.each(['createPaymentMethod', 'downloadInvoice'] as const)(
    '%s preserves advertised ORG_ADMIN billing access',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        OrganizationBillingWriteController.prototype[method],
      );
      expect(roles).toContain(UserRole.ORG_ADMIN);
    },
  );
});
