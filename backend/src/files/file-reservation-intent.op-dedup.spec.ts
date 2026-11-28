import { FileReservationService } from './file-reservation.service';
import * as authority from './file-lifecycle-authority.helper';

// OP-DEDUP-FU-FILES-INTENT: feature 54 reserve deduplicates on intent_id.
const scope = {
  tenantId: 'tn',
  organizationId: 'org',
  actorId: 'actor',
} as any;
const request = {
  category: 'document',
  fileName: 'a.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 10,
  intentId: 'intent-0001',
} as any;

function world() {
  const rows: any[] = [];
  const prisma = {
    file_upload_intents: {
      findFirst: jest.fn(
        async ({ where }: any) =>
          rows.find(
            (r) =>
              r.tenant_id === where.tenant_id &&
              r.intent_id === where.intent_id,
          ) ?? null,
      ),
      count: jest.fn(async () => 0),
      create: jest.fn(async ({ data }: any) => {
        if (
          data.intent_id &&
          rows.some(
            (r) =>
              r.tenant_id === data.tenant_id && r.intent_id === data.intent_id,
          )
        ) {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        const row = {
          id: `res-${rows.length + 1}`,
          consumed_at: null,
          ...data,
        };
        rows.push(row);
        return row;
      }),
    },
  };
  const store = {
    createUploadCapability: jest.fn(async (_b: string, p: string) => ({
      url: `https://upload/${p}`,
    })),
  };
  return {
    rows,
    prisma,
    store,
    service: new FileReservationService(prisma as any, store as any),
  };
}

describe('OP-DEDUP-FU-FILES-INTENT feature 54 reserve deduplicates on intent_id', () => {
  beforeEach(() =>
    jest
      .spyOn(authority, 'assertFileLifecycleAuthority')
      .mockResolvedValue(undefined as never),
  );
  afterEach(() => jest.restoreAllMocks());

  it('the same tenant and intent returns the same reservation without a second row', async () => {
    const { service, rows } = world();
    const first = await service.reserve(scope, request);
    const second = await service.reserve(scope, request);
    expect(second.reservationId).toBe(first.reservationId);
    expect(rows).toHaveLength(1);
  });

  it('a conflicting payload under the same intent is refused with 409', async () => {
    const { service, rows } = world();
    await service.reserve(scope, request);
    await expect(
      service.reserve(scope, { ...request, sizeBytes: 11 }),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY.KEY.CONFLICT' });
    await expect(
      service.reserve({ ...scope, actorId: 'other' }, request),
    ).rejects.toMatchObject({ code: 'IDEMPOTENCY.KEY.CONFLICT' });
    expect(rows).toHaveLength(1);
  });

  it('the same intent in another tenant is a separate reservation', async () => {
    const { service, rows } = world();
    const a = await service.reserve(scope, request);
    const b = await service.reserve({ ...scope, tenantId: 'tn2' }, request);
    expect(b.reservationId).not.toBe(a.reservationId);
    expect(rows).toHaveLength(2);
  });

  it('a consumed or expired reservation is not replayed', async () => {
    const { service, rows } = world();
    await service.reserve(scope, request);
    rows[0].consumed_at = new Date();
    await expect(service.reserve(scope, request)).rejects.toMatchObject({
      code: 'IDEMPOTENCY.KEY.CONFLICT',
    });
  });

  it('a concurrent reserve that loses the unique index returns the winner', async () => {
    const { service, prisma, rows } = world();
    await service.reserve(scope, request);
    const realFind = prisma.file_upload_intents.findFirst;
    prisma.file_upload_intents.findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockImplementation(realFind);
    const raced = await service.reserve(scope, request);
    expect(raced.reservationId).toBe(rows[0].id);
    expect(rows).toHaveLength(1);
  });

  it('the controller forwards the body intent_id', () => {
    const src = require('fs').readFileSync(
      require.resolve('./api-file-issuance-routes.helper.ts'),
      'utf8',
    );
    expect(src).toMatch(/intentId: dto\.intent_id/);
  });
});
