/**
 * Feature 55 test fixtures: enabled copies of the two catalogue contracts,
 * fixture keys (random per run, never real) and signed-request builders, plus
 * an in-memory Prisma double for the callback tables. Test-only.
 */
import { createHmac, randomBytes } from 'crypto';
import {
  PROVIDER_CALLBACK_CATALOGUE,
  type ProviderOperationContract,
} from './provider-callback-contract.helper';
import type { ProviderRoutingCandidate } from './provider-callback-verifier.helper';
import { ProductionSignalService } from '../audit/production-signal.service';
import { ProviderCallbackService } from './provider-callback.service';

export const RESEND_OP = 'resend.email.delivery-status';
export const PAYMENT_OP = 'fixture.payment.settlement';

export function enabledCatalogue(): ProviderOperationContract[] {
  return PROVIDER_CALLBACK_CATALOGUE.map((c) => ({ ...c, enabled: true }));
}

export function contractFor(op: string): ProviderOperationContract {
  return enabledCatalogue().find((c) => c.providerOperation === op)!;
}

export const TENANT_A = '00000000-0000-4000-8000-00000000000a';
export const TENANT_B = '00000000-0000-4000-8000-00000000000b';
export const SCHOOL_A = '00000000-0000-4000-8000-0000000000a1';

export function fixtureKey(keyId = 'k1') {
  return { keyId, secret: randomBytes(32) };
}

export function candidate(
  overrides: Partial<ProviderRoutingCandidate> = {},
): ProviderRoutingCandidate {
  return {
    tenantId: TENANT_A,
    organizationId: SCHOOL_A,
    providerAccountRef: 'acct_a',
    environment: 'production',
    keys: [fixtureKey()],
    ...overrides,
  };
}

export interface SignedRequest {
  rawBody: Buffer;
  headers: Record<string, string>;
}

export function signResend(
  secret: Buffer,
  body: string,
  opts: { id?: string; ts?: number } = {},
): SignedRequest {
  const id = opts.id ?? 'msg_evt_1';
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  const rawBody = Buffer.from(body, 'utf8');
  const sig = createHmac('sha256', secret)
    .update(Buffer.concat([Buffer.from(`${id}.${ts}.`), rawBody]))
    .digest('base64');
  return {
    rawBody,
    headers: {
      'svix-id': id,
      'svix-timestamp': ts,
      'svix-signature': `v1,${sig}`,
    },
  };
}

export function signPayment(
  secret: Buffer,
  body: string,
  opts: {
    id?: string;
    ts?: number;
    account?: string;
    environment?: string;
    keyId?: string;
  } = {},
): SignedRequest {
  const id = opts.id ?? 'pay_evt_1';
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  const account = opts.account ?? 'acct_a';
  const environment = opts.environment ?? 'production';
  const rawBody = Buffer.from(body, 'utf8');
  const sig = createHmac('sha256', secret)
    .update(
      Buffer.concat([
        Buffer.from(`${ts}.${id}.${account}.${environment}.`),
        rawBody,
      ]),
    )
    .digest('hex');
  return {
    rawBody,
    headers: {
      'x-bp-timestamp': ts,
      'x-bp-event-id': id,
      'x-bp-account': account,
      'x-bp-environment': environment,
      'x-bp-key-id': opts.keyId ?? 'k1',
      'x-bp-signature': `v1=${sig}`,
    },
  };
}

type Row = Record<string, unknown>;

/**
 * Minimal in-memory double for the feature-55 tables with transaction
 * rollback semantics (a throwing callback discards every write) and a unique
 * index on the receipt key. `failNextTransaction` simulates a crash BEFORE
 * the durable receipt commits.
 */
export class CallbackTablesDouble {
  receipts: Row[] = [];
  reconciliations: Row[] = [];
  audit: Row[] = [];
  contracts: Row[] = [];
  accounts: Row[] = [];
  failNextTransaction = false;
  private seq = 0;

  private table(rows: () => Row[], set: (r: Row[]) => void) {
    const match = (row: Row, where: Row = {}) =>
      Object.entries(where).every(([k, v]) =>
        v && typeof v === 'object' && 'in' in v
          ? (v.in as unknown[]).includes(row[k])
          : row[k] === v,
      );
    return {
      findFirst: ({ where }: { where?: Row }) =>
        Promise.resolve(rows().find((r) => match(r, where)) ?? null),
      findMany: ({ where, take }: { where?: Row; take?: number }) =>
        Promise.resolve(
          rows()
            .filter((r) => match(r, where))
            .slice(0, take ?? 1000),
        ),
      count: ({ where }: { where?: Row }) =>
        Promise.resolve(rows().filter((r) => match(r, where)).length),
      create: ({ data }: { data: Row }) => {
        const row = {
          id: `id-${++this.seq}`,
          version: 1,
          duplicate_count: 0,
          outcome: null,
          ...data,
        };
        set([...rows(), row]);
        return Promise.resolve(row);
      },
      updateMany: ({ where, data }: { where?: Row; data: Row }) => {
        let count = 0;
        set(
          rows().map((r) => {
            if (!match(r, where)) return r;
            count += 1;
            const next = { ...r };
            for (const [k, v] of Object.entries(data)) {
              next[k] =
                v && typeof v === 'object' && 'increment' in (v as Row)
                  ? ((r[k] ?? 0) as number) + ((v as Row).increment as number)
                  : v;
            }
            return next;
          }),
        );
        return Promise.resolve({ count });
      },
    };
  }

  client() {
    const tx = {
      provider_callback_receipts: this.table(
        () => this.receipts,
        (r) => (this.receipts = r),
      ),
      provider_callback_reconciliations: this.table(
        () => this.reconciliations,
        (r) => (this.reconciliations = r),
      ),
      audit_logs: this.table(
        () => this.audit,
        (r) => (this.audit = r),
      ),
      provider_callback_accounts: this.table(
        () => this.accounts,
        (r) => (this.accounts = r),
      ),
    };
    return {
      ...tx,
      provider_operation_contracts: {
        findUnique: ({
          where,
        }: {
          where: {
            provider_operation_contract_version: {
              provider_operation: unknown;
              contract_version: unknown;
            };
          };
        }) =>
          Promise.resolve(
            this.contracts.find(
              (c) =>
                c.provider_operation ===
                  where.provider_operation_contract_version
                    .provider_operation &&
                c.contract_version ===
                  where.provider_operation_contract_version.contract_version,
            ) ?? null,
          ),
      },
      $transaction: async (fn: (t: unknown) => Promise<unknown>) => {
        const snapshot = [this.receipts, this.reconciliations, this.audit];
        try {
          if (this.failNextTransaction) {
            this.failNextTransaction = false;
            throw new Error('simulated crash before commit');
          }
          return await fn(tx);
        } catch (error) {
          [this.receipts, this.reconciliations, this.audit] = snapshot;
          throw error;
        }
      },
    };
  }
}

/**
 * A real ProviderCallbackService over the table double with one enabled
 * contract row and one routed account (tenant A / school A, `acct_a`,
 * production, key `k1`).
 */
export function callbackHarness(op: string) {
  const db = new CallbackTablesDouble();
  const key = fixtureKey();
  db.contracts.push({
    provider_operation: op,
    contract_version: contractFor(op).contractVersion,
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
    db.client() as never,
    signals,
    enabledCatalogue(),
    { resolveKeys: () => Promise.resolve([key]) },
    { admits: () => true },
  );
  return { db, key, service, signals };
}

/** 'ok' or the DomainException code a promise rejected with. */
export async function callbackOutcome(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return 'ok';
  } catch (error) {
    return (error as { code?: string }).code ?? 'error';
  }
}
