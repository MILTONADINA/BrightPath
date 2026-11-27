import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  TenancyLifecycleActivateDto,
  TenancyLifecycleCreateOfferDto,
  TenancyLifecycleListOffersQueryDto,
  TenancyLifecyclePresentOfferDto,
} from './commercial-offer.dto';

describe('commercial offer dto transforms', () => {
  it('coerces numeric query and body fields', async () => {
    const created = plainToInstance(TenancyLifecycleCreateOfferDto, {
      offer_key: 'pilot',
      plan_code: 'pilot',
      eligible_tenant_id: '11111111-1111-4111-8111-111111111111',
      country_code: 'KE',
      currency: 'KES',
      price_amount: '0',
      billing_period: 'agreement',
      tax_code: 'EXEMPT',
      tax_rate: '0',
      entitlements: { attendance: true },
      trial_days: '14',
      terms_ref: 'OWNER-COMMERCIAL-001',
      valid_from: '2026-01-01T00:00:00.000Z',
      valid_to: '2027-01-01T00:00:00.000Z',
      intent_id: 'idem-test-1',
    });
    expect(created.trial_days).toBe(14);
    expect(await validate(created)).toEqual([]);

    const present = plainToInstance(TenancyLifecyclePresentOfferDto, {
      offer_id: '11111111-1111-4111-8111-111111111111',
      offer_version: '2',
      terms_digest: 'a'.repeat(64),
      intent_id: 'idem-test-1',
    });
    expect(present.offer_version).toBe(2);

    const list = plainToInstance(TenancyLifecycleListOffersQueryDto, {
      limit: '10',
    });
    expect(list.limit).toBe(10);

    const activate = plainToInstance(TenancyLifecycleActivateDto, {
      ...present,
      evidence_ref: 'paper-1',
    });
    expect(activate.evidence_ref).toBe('paper-1');
  });
});
