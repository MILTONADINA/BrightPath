import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CreateContributionOfferDto } from './alumni-contribution-model.dto';

// Spec: features/feature-44-alumni-contribution-model.md US-44.4 (independent
// test: "Send tax_deductible: true with an in-kind offer; the field is rejected
// as unknown") and FR-009. Mirrors the global ValidationPipe in app-setup.ts
// (whitelist + forbidNonWhitelisted), so the rejection is the real pipe's.

const pipe = { whitelist: true, forbidNonWhitelisted: true } as const;

const validOffer = {
  family: 'in_kind',
  relationship_version_id: '22222222-2222-4222-8222-222222222222',
  in_kind_aggregate_id: '33333333-3333-4333-8333-333333333333',
  intent_id: 'intent-whitelist-1',
  description: 'Ten laptops for the computer lab',
};

function unknownKeys(payload: Record<string, unknown>): string[] {
  const dto = plainToInstance(CreateContributionOfferDto, payload);
  return validateSync(dto, pipe).map((error) => error.property);
}

describe('alumni contribution offer whitelist (US-44.4, FR-009)', () => {
  it('US-44.4 accepts the in-kind offer without any tax or amount key', () => {
    expect(unknownKeys(validOffer)).toEqual([]);
  });

  it('US-44.4 rejects tax_deductible: true on an in-kind offer as an unknown property', () => {
    expect(unknownKeys({ ...validOffer, tax_deductible: true })).toContain(
      'tax_deductible',
    );
  });

  it('US-44.4 rejects tax_receipt_issued and receipt_issued as unknown properties', () => {
    expect(unknownKeys({ ...validOffer, tax_receipt_issued: true })).toContain(
      'tax_receipt_issued',
    );
    expect(unknownKeys({ ...validOffer, receipt_issued: true })).toContain(
      'receipt_issued',
    );
  });

  it('US-44.4 rejects a typed amount on an offer as an unknown property (FR-005)', () => {
    expect(unknownKeys({ ...validOffer, amount: 500 })).toContain('amount');
  });
});
