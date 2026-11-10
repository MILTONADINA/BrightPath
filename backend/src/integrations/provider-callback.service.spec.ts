import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ProductionSignalService } from '../audit/production-signal.service';
import { ProviderCallbackService } from './provider-callback.service';
import type { ProviderCallbackKey } from './provider-callback-verifier.helper';
import {
  CallbackTablesDouble,
  contractFor,
  enabledCatalogue,
  fixtureKey,
  PAYMENT_OP,
  RESEND_OP,
  SCHOOL_A,
  signPayment,
  signResend,
  TENANT_A,
} from './provider-callback.spec-helper';

const NOW = 1_800_000_000_000;
const TS = NOW / 1000;
const BODY =
  '{"status":"settled","reference":"R-1","payer_name":"Jane","phone":"+254700000000"}';

function setup(op: string) {
  const db = new CallbackTablesDouble();
  const key: ProviderCallbackKey = fixtureKey();
  const contract = contractFor(op);
  db.contracts.push({
    provider_operation: op,
    contract_version: contract.contractVersion,
    enabled: true,
  });
  db.accounts.push({
    id: 'acc-1',
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
    provider_operation: op,
    provider_account_ref: 'acct_a',
    environment: 'production',
    key_refs: ['k1'],
    enabled: true,
  });
  const signals = new ProductionSignalService();
  const service = new ProviderCallbackService(
    db.client(),
    signals,
    enabledCatalogue(),
    { resolveKeys: async () => [key] },
    { admits: () => true },
  );
  return { db, key, service, signals };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'ok';
  } catch (error) {
    return (error as DomainException).code;
  }
}

describe('FR-004 durable receipt before acknowledgement', () => {
  it('FR-004 commits the receipt and its audit fact before returning the acknowledgement', async () => {
    const { db, key, service } = setup(PAYMENT_OP);
    const req = signPayment(key.secret, BODY, { ts: TS });
    const ack = await service.receive(
      PAYMENT_OP,
      req.rawBody,
      req.headers,
      NOW,
    );
    expect(ack.status).toBe(200);
    expect(ack.body).toEqual({
      received: true,
      state: 'RECEIVED',
      result: { status: 'settled', reference: 'R-1' },
    });
    expect(db.receipts).toHaveLength(1);
    expect(db.receipts[0]).toMatchObject({
      tenant_id: TENANT_A,
      organization_id: SCHOOL_A,
      state: 'RECEIVED',
    });
    expect(JSON.stringify(db.receipts[0])).not.toMatch(/Jane|254700000000/);
    expect(db.audit.map((a) => a.action)).toEqual([
      'provider.callback.received',
    ]);
  });

  it('FR-004 a crash before the durable receipt yields no success acknowledgement', async () => {
    const { db, key, service } = setup(PAYMENT_OP);
    const req = signPayment(key.secret, BODY, { ts: TS });
    db.failNextTransaction = true;
    expect(
      await codeOf(service.receive(PAYMENT_OP, req.rawBody, req.headers, NOW)),
    ).toBe(ErrorCode.PROVIDER_CALLBACK_UNAVAILABLE);
    expect(db.receipts).toHaveLength(0);
    expect(db.audit).toHaveLength(0);
  });

  it('FR-004 a retry after the durable receipt observes the same event and outcome', async () => {
    const { db, key, service } = setup(PAYMENT_OP);
    const first = signPayment(key.secret, BODY, { ts: TS });
    const ack1 = await service.receive(
      PAYMENT_OP,
      first.rawBody,
      first.headers,
      NOW,
    );
    const retry = signPayment(key.secret, BODY, { ts: TS + 30 });
    const ack2 = await service.receive(
      PAYMENT_OP,
      retry.rawBody,
      retry.headers,
      NOW + 30_000,
    );
    expect(ack2.body.result).toEqual(ack1.body.result);
    expect(db.receipts).toHaveLength(1);
  });

  it('FR-004 a disabled operation answers RELEASE.OPERATION.DISABLED before any read', async () => {
    const db = new CallbackTablesDouble();
    const service = new ProviderCallbackService(
      db.client(),
      new ProductionSignalService(),
    );
    expect(
      await codeOf(service.receive(RESEND_OP, Buffer.from('{}'), {}, NOW)),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    const { service: rowDisabled, db: db2 } = setup(RESEND_OP);
    db2.contracts[0].enabled = false;
    expect(
      await codeOf(rowDisabled.receive(RESEND_OP, Buffer.from('{}'), {}, NOW)),
    ).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });
});

describe('FR-005 duplicate, conflicting and replayed callbacks', () => {
  it('FR-005 acknowledges a genuine duplicate with the retained result and no second effect', async () => {
    const { db, key, service } = setup(RESEND_OP);
    const body = '{"type":"email.delivered","created_at":"2026-11-10"}';
    const a = signResend(key.secret, body, { ts: TS });
    const b = signResend(key.secret, body, { ts: TS + 5 });
    const ack1 = await service.receive(RESEND_OP, a.rawBody, a.headers, NOW);
    const ack2 = await service.receive(
      RESEND_OP,
      b.rawBody,
      b.headers,
      NOW + 5_000,
    );
    expect(ack2).toEqual(ack1);
    expect(db.receipts).toHaveLength(1);
    expect(db.receipts[0].duplicate_count).toBe(1);
    expect(db.audit.map((x) => x.action)).toEqual([
      'provider.callback.received',
      'provider.callback.duplicate',
    ]);
  });

  it('FR-005 records a conflicting callback for reconciliation and never applies it', async () => {
    const { db, key, service } = setup(PAYMENT_OP);
    const a = signPayment(key.secret, BODY, { ts: TS });
    const b = signPayment(
      key.secret,
      '{"status":"reversed","reference":"R-1"}',
      { ts: TS + 5 },
    );
    await service.receive(PAYMENT_OP, a.rawBody, a.headers, NOW);
    const ack = await service.receive(
      PAYMENT_OP,
      b.rawBody,
      b.headers,
      NOW + 5_000,
    );
    expect(ack.body.result).toEqual({ status: 'settled', reference: 'R-1' });
    expect(db.receipts[0].state).toBe('RECEIVED');
    expect(db.reconciliations).toEqual([
      expect.objectContaining({
        kind: 'CONFLICT',
        receipt_id: db.receipts[0].id,
      }),
    ]);
  });

  it('FR-005 denies a byte-identical replay of an already-seen signed delivery', async () => {
    const { db, key, service } = setup(PAYMENT_OP);
    const a = signPayment(key.secret, BODY, { ts: TS });
    await service.receive(PAYMENT_OP, a.rawBody, a.headers, NOW);
    expect(
      await codeOf(
        service.receive(PAYMENT_OP, a.rawBody, a.headers, NOW + 1_000),
      ),
    ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
    expect(db.receipts[0].duplicate_count).toBe(0);
  });

  it('FR-005 rejects every verification failure with one non-revealing code and no receipt', async () => {
    const { db, service, signals } = setup(PAYMENT_OP);
    const forged = signPayment(fixtureKey().secret, BODY, { ts: TS });
    expect(
      await codeOf(
        service.receive(PAYMENT_OP, forged.rawBody, forged.headers, NOW),
      ),
    ).toBe(ErrorCode.PROVIDER_CALLBACK_REJECTED);
    expect(db.receipts).toHaveLength(0);
    expect(JSON.stringify(signals.snapshot())).not.toMatch(/acct_a|R-1|Jane/);
  });
});
