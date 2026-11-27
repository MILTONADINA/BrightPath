import { ConflictException } from '@nestjs/common';
import { assertMpesaInvoiceCanSettle } from './financial-mpesa-settlement.guard';

const inv = (status: string, currency: string | null = 'KES') => ({
  id: 'i1',
  status,
  currency,
});

describe('assertMpesaInvoiceCanSettle', () => {
  it('refuses a missing invoice', () => {
    expect(() => assertMpesaInvoiceCanSettle(null, 'KES', 'i1')).toThrow(
      ConflictException,
    );
  });

  it.each(['cancelled', 'VOID', 'Refunded'])(
    'refuses a terminal %s invoice before any credit',
    (s) => {
      expect(() => assertMpesaInvoiceCanSettle(inv(s), 'KES', 'i1')).toThrow(
        'cannot receive the completed M-Pesa payment',
      );
    },
  );

  it('refuses a currency mismatch, case-insensitively normalised', () => {
    expect(() =>
      assertMpesaInvoiceCanSettle(inv('sent', 'USD'), 'kes', 'i1'),
    ).toThrow('payment currency KES does not match invoice currency USD');
  });

  it('defaults both missing currencies to KES and accepts a settleable invoice', () => {
    expect(() =>
      assertMpesaInvoiceCanSettle(inv('sent', null), null, 'i1'),
    ).not.toThrow();
    expect(() =>
      assertMpesaInvoiceCanSettle(inv('partial', 'kes'), 'KES', 'i1'),
    ).not.toThrow();
  });

  it('a null payment currency is KES, so it mismatches a non-KES invoice', () => {
    expect(() =>
      assertMpesaInvoiceCanSettle(inv('sent', 'UGX'), null, 'i1'),
    ).toThrow(ConflictException);
  });
});
