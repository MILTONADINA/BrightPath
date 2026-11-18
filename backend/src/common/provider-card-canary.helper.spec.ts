import * as fs from 'fs';
import * as path from 'path';
import {
  containsCardNumber,
  containsCardNumberDeep,
  hasForbiddenCardField,
  maskedCardHint,
  passesLuhn,
} from './provider-card-canary.helper';

const CANARY = '4111111111111111';

describe('FR-011 card-number and credential canary', () => {
  it('FR-011 detects a Luhn-valid card number in text, nested values and keys', () => {
    expect(passesLuhn(CANARY)).toBe(true);
    expect(containsCardNumber(`charge ${CANARY} now`)).toBe(true);
    expect(containsCardNumber('4111 1111 1111 1111')).toBe(true);
    expect(containsCardNumber('4111111111111112')).toBe(false);
    expect(containsCardNumberDeep({ a: [{ b: CANARY }] })).toBe(true);
    expect(containsCardNumberDeep({ [CANARY]: 1 })).toBe(true);
    expect(containsCardNumberDeep({ amount_minor: '150000', currency: 'KES' })).toBe(false);
  });

  it('FR-011 refuses PAN/CVV-shaped fields and masks display hints to brand plus last four', () => {
    expect(hasForbiddenCardField({ card_number: 'x' })).toBe(true);
    expect(hasForbiddenCardField({ CVV: 'x' })).toBe(true);
    expect(hasForbiddenCardField({ payer_id: 'x' })).toBe(false);
    expect(maskedCardHint('Visa', '4242')).toBe('Visa ****4242');
    expect(maskedCardHint('Visa', CANARY)).toBeNull();
    expect(maskedCardHint('<script>', '4242')).toBeNull();
  });

  it('FR-011 no feature-75 DTO, model or migration declares a card-number, CVV or expiry field', () => {
    const root = path.resolve(__dirname, '..', '..');
    const files = [
      path.join(root, 'src/finance/dto/provider-money-messages-identity.dto.ts'),
      path.join(root, 'prisma/schema.prisma'),
    ];
    const fieldPattern = /\b(pan|card_number|cardNumber|cvv|cvc|exp_month|exp_year)\s*[!?]?\s*[:\s]/;
    for (const file of files) {
      const text = fs.readFileSync(file, 'utf8');
      const block =
        file.endsWith('schema.prisma')
          ? (text.match(/model payment_methods_tokens \{[\s\S]*?\n\}/)?.[0] ?? '')
          : text;
      expect(block.length).toBeGreaterThan(0);
      expect(fieldPattern.test(block)).toBe(false);
    }
  });
});
