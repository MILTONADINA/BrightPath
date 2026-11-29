import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { FinanceGatewaySettingsService } from '../finance/finance-gateway-settings.service';
import type { PrismaService } from '../prisma/prisma.service';
import { validateMpesaCharge } from './financial-mpesa-charge.guard';
import { FinancialMpesaService } from './financial-mpesa.service';
import type { InitiateMpesaPaymentDto } from './initiate-mpesa-payment.dto';

jest.mock('./financial-mpesa-charge.guard', () => ({
  validateMpesaCharge: jest.fn(),
}));

// FR-001 (features/feature-55-api-provider-observability.md:59, BP-BLUEPRINT-
// 0411-PROVIDER-CALLBACK-001), INV-MONEY-* provider-effect order (triage row
// 77): school-fee M-Pesa initiation has no admitted callback contract unless
// MPESA_CALLBACK_URL names one. Without it the STK push used to be sent with
// the Safaricom host as the CallBackURL (the outcome could never reach us).
// Admission is answered before any outbound call and before any row.
const dto = {
  phone_number: '254712345678',
  amount: 100,
  invoice_id: '11111111-1111-4111-8111-111111111111',
} as unknown as InitiateMpesaPaymentDto;

function build(callbackUrl: string | undefined) {
  const touched: string[] = [];
  const prisma = new Proxy(
    {},
    {
      get: (_target, property) => {
        touched.push(String(property));
        throw new Error('database touched before admission');
      },
    },
  ) as unknown as PrismaService;
  const gateways = {
    getForTenant: jest.fn().mockRejectedValue(new Error('gateway read')),
  };
  const config = {
    get: (key: string) =>
      key === 'MPESA_CALLBACK_URL' ? callbackUrl : undefined,
  } as unknown as ConfigService;
  const service = new FinancialMpesaService(
    prisma,
    config,
    gateways as unknown as FinanceGatewaySettingsService,
  );
  return { service, touched, gateways };
}

describe('school-fee M-Pesa initiation callback admission (row 77)', () => {
  let fetchSpy: jest.SpyInstance;
  beforeEach(() => {
    jest.clearAllMocks();
    fetchSpy = jest.spyOn(global, 'fetch');
  });
  afterEach(() => fetchSpy.mockRestore());

  it.each([
    ['unset', undefined],
    ['empty', ''],
    ['blank', '   '],
    ['not https', 'http://example.com/callback'],
    ['not a URL', 'callback'],
    ['the Safaricom API host', 'https://api.safaricom.co.ke/callback'],
    ['the Safaricom sandbox host', 'https://sandbox.safaricom.co.ke/callback'],
  ])(
    'answers 503 with zero fetch, gateway and database calls when MPESA_CALLBACK_URL is %s',
    async (_name, value) => {
      const { service, touched, gateways } = build(value);
      const error = await service
        .initiateMpesaPayment('t1', 'u1', dto)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ServiceUnavailableException);
      expect(
        (error as ServiceUnavailableException).getResponse(),
      ).toMatchObject({
        code: 'MPESA_NOT_CONFIGURED',
      });
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(gateways.getForTenant).not.toHaveBeenCalled();
      expect(validateMpesaCharge).not.toHaveBeenCalled();
      expect(touched).toEqual([]);
    },
  );

  it('proceeds to the charge validation when an https non-Safaricom callback is configured', async () => {
    (validateMpesaCharge as jest.Mock).mockRejectedValue(new Error('charge'));
    const { service } = build(
      'https://api.example.org/payments/mpesa/callback',
    );
    await expect(service.initiateMpesaPayment('t1', 'u1', dto)).rejects.toThrow(
      'charge',
    );
    expect(validateMpesaCharge).toHaveBeenCalledTimes(1);
  });
});
