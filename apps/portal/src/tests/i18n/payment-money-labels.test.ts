import { describe, expect, it } from 'vitest';
import en from '@/i18n/languages/en/payments.json';
import fr from '@/i18n/languages/fr/payments.json';

describe('M-Pesa amount translations', () => {
  it('do not hardcode a denomination that belongs to the invoice row', () => {
    expect(en.mpesa.amount_label).toBe('Amount');
    expect(fr.mpesa.amount_label).toBe('Montant');
    expect(`${en.mpesa.amount_label} ${fr.mpesa.amount_label}`).not.toContain('KES');
  });
});
