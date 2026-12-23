import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { FinancialMpesaStatusService } from './financial-mpesa-status.service';

jest.mock('./financial-child-scope.helper', () => ({
  readLegacyMpesaStatusPayment: jest.fn(async () => ({ status: 'pending' })),
}));
it.each([
  'MPESA_CONSUMER_KEY',
  'MPESA_CONSUMER_SECRET',
  'MPESA_PASSKEY',
  'MPESA_SHORTCODE',
  'MPESA_ENVIRONMENT',
])(
  'refuses absent, empty and whitespace %s before provider I/O',
  async (name) => {
    const network = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('network must not run'));
    try {
      for (const value of [undefined, '', '   ']) {
        const config: Record<string, string | undefined> = {
          MPESA_CONSUMER_KEY: 'test-key',
          MPESA_CONSUMER_SECRET: 'test-secret',
          MPESA_PASSKEY: 'test-passkey',
          MPESA_SHORTCODE: '000001',
          MPESA_ENVIRONMENT: 'sandbox',
          [name]: value,
        };
        const module = await Test.createTestingModule({
          providers: [
            FinancialMpesaStatusService,
            {
              provide: ConfigService,
              useValue: { get: (key: string) => config[key] },
            },
            { provide: PrismaService, useValue: {} },
          ],
        }).compile();
        await expect(
          module
            .get(FinancialMpesaStatusService)
            .checkMpesaStatus('tenant-1', 'checkout-1'),
        ).rejects.toMatchObject({
          response: { code: 'MPESA_STATUS_UNAVAILABLE' },
        });
        await module.close();
      }
      expect(network).not.toHaveBeenCalled();
    } finally {
      network.mockRestore();
    }
  },
);
