import { Test, TestingModule } from '@nestjs/testing';
import { BillingCurrencyRatesService } from './billing-currency-rates.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BillingCurrencyRatesService', () => {
  let service: BillingCurrencyRatesService;
  let prisma: { currency_rates: { findFirst: jest.Mock } };

  beforeEach(async () => {
    prisma = {
      currency_rates: {
        findFirst: jest.fn().mockResolvedValue({ rate: '129.5' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BillingCurrencyRatesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(BillingCurrencyRatesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns 1 for identical currencies without a DB hit', async () => {
    const res = await service.getRate({ from: 'usd', to: 'USD' });
    expect(res).toEqual({ rate: 1 });
    expect(prisma.currency_rates.findFirst).not.toHaveBeenCalled();
  });

  it('returns the most-recent rate on/before the date', async () => {
    const res = await service.getRate({
      from: 'usd',
      to: 'kes',
      date: '2026-06-01',
    });
    const arg = prisma.currency_rates.findFirst.mock.calls[0][0];
    expect(arg.where.from_currency).toBe('USD');
    expect(arg.where.to_currency).toBe('KES');
    expect(arg.where.effective_date).toEqual({ lte: new Date('2026-06-01') });
    expect(arg.orderBy).toEqual({ effective_date: 'desc' });
    expect(res).toEqual({ rate: 129.5 });
  });

  it('returns rate null when the pair is unknown (portal falls back)', async () => {
    prisma.currency_rates.findFirst.mockResolvedValueOnce(null);
    expect(await service.getRate({ from: 'USD', to: 'XYZ' })).toEqual({
      rate: null,
    });
  });
});
