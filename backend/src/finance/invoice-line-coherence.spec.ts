import { BadRequestException } from '@nestjs/common';
import { assertInvoiceLinesCoherent } from './invoice-line-coherence';

describe('assertInvoiceLinesCoherent', () => {
  const line = (overrides: Record<string, unknown> = {}) => ({
    description: 'Tuition',
    amount: 10.1,
    ...overrides,
  });

  it('accepts the default one-unit representation', () => {
    expect(() => assertInvoiceLinesCoherent([line()])).not.toThrow();
  });

  it('accepts an exact free line with the nullable quantity default', () => {
    expect(() =>
      assertInvoiceLinesCoherent([
        line({ amount: 0, quantity: null, unit_price: 0 }),
      ]),
    ).not.toThrow();
  });

  it.each([0, 0.5])(
    'rejects quantity %s because invoice_items.quantity is a positive Int',
    (quantity) => {
      expect(() =>
        assertInvoiceLinesCoherent([
          line({ quantity, unit_price: quantity === 0 ? 10.1 : 20.2 }),
        ]),
      ).toThrow(BadRequestException);
    },
  );

  it('rejects a quantity without a coherent unit price', () => {
    expect(() => assertInvoiceLinesCoherent([line({ quantity: 2 })])).toThrow(
      /does not equal/i,
    );
  });

  it('rejects a unit price that disagrees with the default quantity of one', () => {
    expect(() =>
      assertInvoiceLinesCoherent([line({ unit_price: 5.05 })]),
    ).toThrow(/does not equal/i);
  });

  it('rejects an exact one-cent rendered-versus-billed mismatch', () => {
    expect(() =>
      assertInvoiceLinesCoherent([
        line({ amount: 10.11, quantity: 1, unit_price: 10.1 }),
      ]),
    ).toThrow(/does not equal/i);
  });
});
