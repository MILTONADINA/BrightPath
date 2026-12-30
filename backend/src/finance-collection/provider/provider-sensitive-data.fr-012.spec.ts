import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { FinanceCollectionProviderIntentDto } from './dto/finance-collection-provider.dto';
import { findAdmission } from './provider-admission.register';
import {
  containsCardNumber,
  holdsCardOrCredential,
  redactForLog,
  refuseCardOrCredential,
} from './provider-sensitive-data.helper';
import {
  ACCOUNT,
  ACTOR,
  admission,
  harness,
  intentDto,
  OPERATION,
  signedCallback,
  successEvent,
  TENANT,
} from './provider.spec-harness';

// Luhn-valid test card numbers published for sandbox use only.
const CARD = '4111111111111111';

/**
 * FR-012 (BP-CAND-0450): no path accepts or stores raw card data or provider
 * credentials, logs redact, and an inbound-collection admission never admits
 * payout, recurring mandate or refund.
 */
describe('FR-012 no card data or credentials; per-kind admission', () => {
  it('the intent DTO refuses card-shaped and credential fields (whitelist)', async () => {
    const dto = plainToInstance(FinanceCollectionProviderIntentDto, {
      ...intentDto(),
      card_number: CARD,
      cvv: '123',
      api_key: 'x',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const props = errors.map((e) => e.property).sort();
    expect(props).toEqual(['api_key', 'card_number', 'cvv']);
  });

  it('the DTO has no client amount, currency, account or callback field', async () => {
    const dto = plainToInstance(FinanceCollectionProviderIntentDto, {
      ...intentDto(),
      amount: '1.00',
      currency: 'USD',
      merchant_account_ref: 'other',
      callback_url: 'https://attacker.invalid',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property).sort()).toEqual([
      'amount',
      'callback_url',
      'currency',
      'merchant_account_ref',
    ]);
  });

  it('detects card numbers by Luhn and ignores opaque uuids', () => {
    expect(containsCardNumber(`pay ${CARD} now`)).toBe(true);
    expect(containsCardNumber('4111 1111 1111 1111')).toBe(true);
    expect(containsCardNumber('4111111111111112')).toBe(false);
    expect(containsCardNumber('11111111-1111-4111-8111-111111111111')).toBe(
      false,
    );
  });

  it('refuses nested card or credential content before any provider path', () => {
    expect(holdsCardOrCredential({ a: { b: [{ pan: '1' }] } })).toBe(true);
    expect(holdsCardOrCredential({ note: CARD })).toBe(true);
    expect(holdsCardOrCredential(intentDto())).toBe(false);
    expect(() => refuseCardOrCredential({ secret: 'x' })).toThrow(
      DomainException,
    );
  });

  it('service-level refusal: a smuggled card value never reaches the adapter or a store', async () => {
    const h = harness();
    const dto = { ...intentDto(), extra: CARD } as ReturnType<typeof intentDto>;
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000010', dto),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.initiateSpy).not.toHaveBeenCalled();
    expect(h.db.provider_intents.rows).toHaveLength(0);
  });

  it('redacts card numbers and key-shaped strings from log lines', () => {
    const line = redactForLog(`card=${CARD} key=${'Z'.repeat(50)} ok=ref-1`);
    expect(line).not.toContain(CARD);
    expect(line).not.toContain('Z'.repeat(50));
    expect(line).toContain('ok=ref-1');
  });

  it('stores only the digest of callback bytes, never the payload', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000011',
      intentDto(),
    );
    const { raw, headers } = signedCallback(
      successEvent(res.effect_id, { note: CARD }),
    );
    await h.callbacks.receive(OPERATION, raw, headers);
    const stored = JSON.stringify([
      h.db.provider_evidence.rows,
      h.db.provider_settlements.rows,
      h.db.audit_logs.rows,
      h.db.provider_intents.rows,
    ]);
    expect(stored).not.toContain(CARD);
    expect(h.db.provider_evidence.rows[0].canonical_digest).toMatch(
      /^[0-9a-f]{64}$/,
    );
  });

  it.each(['payout', 'recurring_mandate', 'refund'] as const)(
    'an inbound-collection admission never admits %s',
    (kind) => {
      expect(findAdmission([admission()], OPERATION, kind)).toBeUndefined();
      expect(
        findAdmission([admission()], OPERATION, 'inbound_collection')
          ?.merchant_account_ref,
      ).toBe(ACCOUNT);
    },
  );
});
