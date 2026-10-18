import {
  BadRequestException,
  ForbiddenException,
  ValidationPipe,
} from '@nestjs/common';
import { validate } from 'class-validator';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { type RoleScopedRequest } from '../auth/roles.guard';
import {
  InitiateSubscriptionMpesaPaymentDto,
  InitiateSubscriptionStripePaymentDto,
} from './dto/subscription-payment-initiation.dto';
import { SubscriptionPaymentInitiationController } from './subscription-payment-initiation.controller';

const TENANT = '22222222-2222-4222-8222-222222222222';
const INVOICE = '11111111-1111-4111-8111-111111111111';

function request(tenantWide: boolean, tenantId: string | null = TENANT) {
  return {
    user: { sub: 'user-1', tenant_id: tenantId },
    organizationScope: {
      tenantWide,
      organizationIds: tenantWide ? [] : ['school-1'],
    },
  } as unknown as RoleScopedRequest;
}

describe('SubscriptionPaymentInitiationController', () => {
  const stripe = { initiate: jest.fn() };
  const mpesa = { initiate: jest.fn() };
  const controller = new SubscriptionPaymentInitiationController(
    stripe as never,
    mpesa as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('derives tenant from the authenticated request for both provider routes', async () => {
    stripe.initiate.mockResolvedValue({ success: true });
    mpesa.initiate.mockResolvedValue({ success: true });
    await controller.stripeIntent(request(true), { invoice_id: INVOICE });
    await controller.mpesaInitiate(request(true), {
      invoice_id: INVOICE,
      phone_number: '254712345678',
    });
    expect(stripe.initiate).toHaveBeenCalledWith(TENANT, INVOICE);
    expect(mpesa.initiate).toHaveBeenCalledWith(
      TENANT,
      INVOICE,
      '254712345678',
    );
  });

  it('rejects a school-scoped finance role from controlling the tenant SaaS bill', () => {
    expect(() =>
      controller.stripeIntent(request(false), { invoice_id: INVOICE }),
    ).toThrow(ForbiddenException);
    expect(stripe.initiate).not.toHaveBeenCalled();
  });

  it('rejects a missing authenticated tenant context', () => {
    expect(() =>
      controller.mpesaInitiate(request(true, null), {
        invoice_id: INVOICE,
        phone_number: '254712345678',
      }),
    ).toThrow(ForbiddenException);
    expect(mpesa.initiate).not.toHaveBeenCalled();
  });

  it('publishes only the approved tenant-billing roles on both mutations', () => {
    const expected = [
      UserRole.OWNER,
      UserRole.ADMIN,
      UserRole.FINANCE,
      UserRole.BURSAR,
      UserRole.PLATFORM_ADMIN,
    ];
    expect(Reflect.getMetadata(ROLES_KEY, controller.stripeIntent)).toEqual(
      expected,
    );
    expect(Reflect.getMetadata(ROLES_KEY, controller.mpesaInitiate)).toEqual(
      expected,
    );
  });

  it('publishes runtime-validatable invoice and Kenyan phone contracts', async () => {
    const stripeDto = Object.assign(
      new InitiateSubscriptionStripePaymentDto(),
      {
        invoice_id: 'foreign-shape',
      },
    );
    const mpesaDto = Object.assign(new InitiateSubscriptionMpesaPaymentDto(), {
      invoice_id: INVOICE,
      phone_number: '555-amount-in-disguise',
    });
    expect(await validate(stripeDto)).toHaveLength(1);
    expect(await validate(mpesaDto)).toHaveLength(1);
    mpesaDto.phone_number = '+254712345678';
    expect(await validate(mpesaDto)).toHaveLength(0);
    expect(mpesaDto).not.toHaveProperty('amount');
    expect(mpesaDto).not.toHaveProperty('tenant_id');
  });

  it('rejects browser-supplied amount and tenant fields at the live DTO boundary', async () => {
    const pipe = new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    await expect(
      pipe.transform(
        { invoice_id: INVOICE, amount: '0.01', tenant_id: 'other' },
        {
          type: 'body',
          metatype: InitiateSubscriptionStripePaymentDto,
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
