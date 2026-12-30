/**
 * Feature 76 test double: a jest-mocked Prisma surface for the webhook tables.
 * `$transaction(fn)` runs `fn` against the same mock so in-transaction writes
 * (audit, intents, deliveries) are observable. Test-only; never imported by
 * production code.
 */
const MODELS = [
  'webhook_subscriptions',
  'webhook_signing_keys',
  'webhook_verification_challenges',
  'webhook_event_types',
  'webhook_outbox',
  'webhook_deliveries',
  'webhook_mutation_intents',
  'webhook_retention_policies',
  'provider_sandbox_case_records',
  'audit_logs',
  'organizations',
] as const;
const METHODS = [
  'findFirst',
  'findMany',
  'create',
  'createMany',
  'update',
  'updateMany',
  'deleteMany',
] as const;

type ModelMock = Record<(typeof METHODS)[number], jest.Mock>;
export type WebhookPrismaMock = Record<(typeof MODELS)[number], ModelMock> & {
  $transaction: jest.Mock;
};

export function makeWebhookPrisma(): WebhookPrismaMock {
  const prisma = {} as WebhookPrismaMock;
  for (const model of MODELS) {
    const m = {} as ModelMock;
    for (const method of METHODS) m[method] = jest.fn();
    m.findFirst.mockResolvedValue(null);
    m.findMany.mockResolvedValue([]);
    m.updateMany.mockResolvedValue({ count: 1 });
    m.deleteMany.mockResolvedValue({ count: 0 });
    m.createMany.mockResolvedValue({ count: 0 });
    m.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: `${model}-id`,
        created_at: new Date('2026-11-10T00:00:00Z'),
        ...data,
      }),
    );
    prisma[model] = m;
  }
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) =>
    Promise.resolve(fn(prisma)),
  );
  // An operational school exists for the tenant unless a test says otherwise.
  prisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
  return prisma;
}

export const fakeEncryption = {
  encrypt: jest.fn((v: string) => `enc(${v})`),
  decrypt: jest.fn((v: string) => v.replace(/^enc\((.*)\)$/, '$1')),
};

export const TENANT = '11111111-1111-4111-8111-111111111111';
export const ORG = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '33333333-3333-4333-8333-333333333333';
export const SUB_ID = '44444444-4444-4444-8444-444444444444';
export const INTENT = '55555555-5555-4555-8555-555555555555';

export const PUBLIC_RESOLVER = jest.fn(() =>
  Promise.resolve([{ address: '93.184.216.34', family: 4 }]),
);

export function activeSubscription(overrides: Record<string, unknown> = {}) {
  return {
    id: SUB_ID,
    tenant_id: TENANT,
    organization_id: ORG,
    url: 'https://hooks.example.org/in?token=private',
    events: ['attendance.marked'],
    status: 'ACTIVE',
    version: 3,
    verified_at: new Date('2026-11-01T00:00:00Z'),
    current_key_id: 'key-1',
    intent_id: INTENT,
    request_digest: 'x',
    ...overrides,
  };
}
