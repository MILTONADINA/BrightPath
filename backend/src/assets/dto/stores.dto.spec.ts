import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateStoreTransactionDto,
  ProcessRequisitionDto,
  UpdateStoreItemDto,
} from './stores.dto';

const UUID = '11111111-2222-4333-8444-555555555555';
const INTENT = 'a1111111-2222-4333-8444-555555555555';

// FR-010 (BP-BLUEPRINT-0754-001): every movement carries a stable intent_id; a
// movement without one (or with a non-UUID) must be refused before any write.
describe('FR-010 BP-BLUEPRINT-0754-001: CreateStoreTransactionDto.intent_id', () => {
  const base = { item_id: UUID, type: 'stock_in', quantity: 5 };

  it('refuses a movement without intent_id', async () => {
    const dto = plainToInstance(CreateStoreTransactionDto, base);
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'intent_id')).toBe(true);
  });

  it('refuses a non-UUID intent_id', async () => {
    const dto = plainToInstance(CreateStoreTransactionDto, {
      ...base,
      intent_id: 'receipt-1',
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'intent_id')).toBe(true);
  });

  it('accepts a UUID intent_id', async () => {
    const dto = plainToInstance(CreateStoreTransactionDto, {
      ...base,
      intent_id: INTENT,
    });
    expect(await validate(dto)).toHaveLength(0);
  });
});

describe('CreateStoreTransactionDto', () => {
  it.each(['stock_in', 'stock_out'])(
    'accepts the atomically-applied type %s',
    async (type) => {
      const dto = plainToInstance(CreateStoreTransactionDto, {
        item_id: UUID,
        intent_id: INTENT,
        type,
        quantity: 5,
      });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    },
  );

  // The atomic helper only branches on stock_in/stock_out; an 'adjustment'
  // row would write a ledger movement but never touch on-hand quantity, so the
  // enum must reject it at the ValidationPipe (ledger/stock divergence guard).
  it('rejects type=adjustment which the helper cannot apply', async () => {
    const dto = plainToInstance(CreateStoreTransactionDto, {
      item_id: UUID,
      intent_id: INTENT,
      type: 'adjustment',
      quantity: 5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'type')).toBe(true);
  });

  it('rejects an unknown transaction type', async () => {
    const dto = plainToInstance(CreateStoreTransactionDto, {
      item_id: UUID,
      intent_id: INTENT,
      type: 'transfer',
      quantity: 5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'type')).toBe(true);
  });
});

describe('UpdateStoreItemDto', () => {
  // FR-009/FR-011 (feature-59): on-hand is a ledger projection. The DTO admits
  // any value so the PATCH reaches the typed STOCK.PROJECTION.READ_ONLY (422)
  // refusal instead of a generic whitelist 400; nothing is ever written.
  it('admits a non-negative on-hand quantity so the typed refusal answers', async () => {
    const dto = plainToInstance(UpdateStoreItemDto, { current_quantity: 25 });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors).toHaveLength(0);
  });

  it('admits a negative on-hand quantity so the typed refusal answers, not a 400', async () => {
    const dto = plainToInstance(UpdateStoreItemDto, { current_quantity: -1 });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors).toHaveLength(0);
  });
});

describe('ProcessRequisitionDto', () => {
  it.each(['approved', 'rejected', 'fulfilled'])(
    'accepts status %s',
    async (status) => {
      const dto = plainToInstance(ProcessRequisitionDto, { status });
      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    },
  );

  it('rejects an unknown status', async () => {
    const dto = plainToInstance(ProcessRequisitionDto, { status: 'pending' });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
