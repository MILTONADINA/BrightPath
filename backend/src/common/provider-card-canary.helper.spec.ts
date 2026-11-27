import * as fs from 'fs';
import * as path from 'path';
import { validateSync } from 'class-validator';
import * as providerDtos from '../finance/dto/provider-money-messages-identity.dto';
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
    expect(
      containsCardNumberDeep({ amount_minor: '150000', currency: 'KES' }),
    ).toBe(false);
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
    const fieldPattern =
      /\b(pan|card_number|cardNumber|cvv|cvc|exp_month|exp_year)\s*[!?]?\s*[:\s]/;
    const dtoText = fs.readFileSync(
      path.join(
        root,
        'src/finance/dto/provider-money-messages-identity.dto.ts',
      ),
      'utf8',
    );
    const schemaText = fs.readFileSync(
      path.join(root, 'prisma/schema.prisma'),
      'utf8',
    );
    for (const block of [
      dtoText,
      schemaText.match(/model payment_methods_tokens \{[\s\S]*?\n\}/)?.[0] ??
        '',
    ]) {
      expect(block.length).toBeGreaterThan(0);
      expect(fieldPattern.test(block)).toBe(false);
    }
  });

  it('FR-011 behaviour: every feature-75 provider DTO refuses card-number, CVV and expiry input as undeclared', () => {
    const classes = Object.entries(providerDtos).filter(
      (entry): entry is [string, new () => object] =>
        typeof entry[1] === 'function',
    );
    expect(classes.length).toBeGreaterThan(2);
    const cardField = /^(pan|card_?number|cvv|cvc|exp_month|exp_year)$/i;
    for (const [name, Ctor] of classes) {
      // Every class, input or response: the published schema declares no card field.
      const declared: unknown =
        Reflect.getMetadata(
          'swagger/apiModelPropertiesArray',
          Ctor.prototype,
        ) ?? [];
      expect(Array.isArray(declared) && declared.length > 0).toBe(true);
      const names = (declared as string[]).map((entry) =>
        entry.replace(/^:/, ''),
      );
      expect({
        name,
        card: names.filter((field) => cardField.test(field)),
      }).toEqual({ name, card: [] });
    }
    for (const [name, Ctor] of classes.filter(
      ([className]) => !/(View|Page)Dto$/.test(className),
    )) {
      const probe = Object.assign(new Ctor(), {
        card_number: CANARY,
        cardNumber: CANARY,
        pan: CANARY,
        cvv: '123',
        exp_month: '12',
        exp_year: '2030',
      });
      const refused = validateSync(probe, {
        whitelist: true,
        forbidNonWhitelisted: true,
      })
        .filter((error) => error.constraints?.whitelistValidation)
        .map((error) => error.property)
        .sort();
      expect({ name, refused }).toEqual({
        name,
        refused: [
          'cardNumber',
          'card_number',
          'cvv',
          'exp_month',
          'exp_year',
          'pan',
        ],
      });
    }
    // The money DTO is not vacuous: an empty instance fails its declared rules.
    expect(
      validateSync(new providerDtos.ProviderMoneyOperationDto()).length,
    ).toBeGreaterThan(0);
  });
});
