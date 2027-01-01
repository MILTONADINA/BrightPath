import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FeatureCatalogueDraft } from '@/pages/platform/FeatureCatalogueDraft';

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value } });

describe('J111 feature price entry', () => {
  it.each([
    ['1.235', 'tnd', '1235', 'TND'],
    ['1500', 'UGX', '1500', 'UGX'],
    ['0', 'KES', '0', 'KES'],
  ])('sends %s %s as %s minor units', async (price, currency, minor, code) => {
    const submit = vi.fn().mockResolvedValue(true);
    render(<FeatureCatalogueDraft busy={false} submit={submit} />);
    type(/base price/i, price);
    type(/currency/i, currency);
    type(/^name/i, 'Reports');
    type(/kind/i, 'Module');
    type(/reason/i, 'Add it');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await vi.waitFor(() => expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ price_minor: minor, currency: code })));
  });

  it.each([['1.2345', 'TND'], ['1.5', 'UGX'], ['1,5', 'KES'], ['2', 'XXX']])(
    'refuses %s %s without sending it', (price, currency) => {
      const submit = vi.fn();
      render(<FeatureCatalogueDraft busy={false} submit={submit} />);
      type(/base price/i, price);
      type(/currency/i, currency);
      type(/^name/i, 'Reports');
      type(/kind/i, 'Module');
      type(/reason/i, 'Add it');
      const save = screen.getByRole('button', { name: 'Save draft' });
      expect(save).toHaveProperty('disabled', true);
      fireEvent.click(save);
      expect(submit).not.toHaveBeenCalled();
    });
});
