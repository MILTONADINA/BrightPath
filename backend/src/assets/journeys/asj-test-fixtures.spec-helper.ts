/**
 * Test-only fixtures for the Feature 58 journey specs. A minimal Prisma fake:
 * each model method is a jest.fn and `$transaction` runs the callback on the
 * same fake, so a test can assert which writes happened.
 */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const SCHOOL = '22222222-2222-4222-8222-222222222222';
export const OTHER_SCHOOL = '33333333-3333-4333-8333-333333333333';
export const ACTOR = '44444444-4444-4444-8444-444444444444';
export const OTHER_ACTOR = '55555555-5555-4555-8555-555555555555';
export const ASSET = '66666666-6666-4666-8666-666666666666';
export const INTENT = '77777777-7777-4777-8777-777777777777';
export const INTENT_2 = '88888888-8888-4888-8888-888888888888';

export const SCOPE = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId: ACTOR,
};

const MODELS = [
  'assets',
  'staff',
  'profiles',
  'organizations',
  'user_roles',
  'audit_logs',
  'asset_categories',
  'purchase_requisitions',
  'purchase_orders',
  'purchase_commitments',
  'asset_receipts',
  'asset_receipt_lines',
  'asset_reservations',
  'asset_handovers',
  'asset_handover_acks',
  'asset_assignment_transitions',
  'maintenance_faults',
  'maintenance_out_of_service',
  'maintenance_work_orders',
  'maintenance_acceptances',
  'asset_disposals',
  'asset_disposal_approvals',
  'asset_disposal_evidence',
  'asset_disposal_corrections',
  'stock_advisories',
  'asset_class_activation_inputs',
  'asset_scan_intents',
  'asset_scan_results',
] as const;

const METHODS = [
  'findFirst',
  'findUnique',
  'findMany',
  'create',
  'createMany',
  'update',
  'updateMany',
  'count',
  'aggregate',
  'groupBy',
  'delete',
  'deleteMany',
] as const;

export type FakeModel = Record<(typeof METHODS)[number], jest.Mock>;
export type FakePrisma = Record<(typeof MODELS)[number], FakeModel> & {
  $transaction: jest.Mock;
  $queryRaw: jest.Mock;
};

export function makeFakePrisma(): FakePrisma {
  const fake = {} as FakePrisma;
  for (const model of MODELS) {
    const entry = {} as FakeModel;
    for (const method of METHODS)
      entry[method] = jest.fn().mockResolvedValue(null);
    entry.findMany.mockResolvedValue([]);
    entry.count.mockResolvedValue(0);
    entry.updateMany.mockResolvedValue({ count: 1 });
    entry.createMany.mockResolvedValue({ count: 0 });
    entry.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: `${model}-row`,
          ...data,
        }),
    );
    fake[model] = entry;
  }
  fake.$transaction = jest.fn((cb: (tx: FakePrisma) => unknown) =>
    Promise.resolve(cb(fake)),
  );
  fake.$queryRaw = jest.fn().mockResolvedValue([]);
  // A person or school named in a body is the caller's own (INV-TENANCY-100);
  // the refusals are proven in asj-person-target-ids.INV-TENANCY-100.http.spec.ts.
  fake.profiles.findFirst.mockResolvedValue({ id: 'school-person' });
  fake.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
  return fake;
}

/** Every write method called on a model, flattened, for "never writes" checks. */
export function writesTo(fake: FakePrisma, model: keyof FakePrisma): number {
  const m = fake[model] as FakeModel;
  return [
    'create',
    'createMany',
    'update',
    'updateMany',
    'delete',
    'deleteMany',
  ]
    .map((k) => (m[k as keyof FakeModel] as jest.Mock).mock.calls.length)
    .reduce((a, b) => a + b, 0);
}
