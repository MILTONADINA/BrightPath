import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateStoreTransactionDto,
  ProcessRequisitionDto,
  UpdateStoreItemDto,
} from './stores.dto';

const UUID = '11111111-2222-4333-8444-555555555555';

describe('CreateStoreTransactionDto', () => {
  it.each(['stock_in', 'stock_out'])(
    'accepts the atomically-applied type %s',
    async (type) => {
      const dto = plainToInstance(CreateStoreTransactionDto, {
        item_id: UUID,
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
      type: 'adjustment',
      quantity: 5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'type')).toBe(true);
  });

  it('rejects an unknown transaction type', async () => {
    const dto = plainToInstance(CreateStoreTransactionDto, {
      item_id: UUID,
      type: 'transfer',
      quantity: 5,
    });
    const errors = await validate(dto);
    expect(errors.some((e) => e.property === 'type')).toBe(true);
  });
});

describe('UpdateStoreItemDto', () => {
  it('accepts a non-negative on-hand quantity', async () => {
    const dto = plainToInstance(UpdateStoreItemDto, { current_quantity: 25 });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('rejects a negative on-hand quantity', async () => {
    const dto = plainToInstance(UpdateStoreItemDto, { current_quantity: -1 });
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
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
