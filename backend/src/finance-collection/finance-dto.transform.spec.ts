import { plainToInstance } from 'class-transformer';
import {
  FinanceDisputeListQueryDto,
  FinanceDisputeResolveDto,
} from './dto/finance-dispute.dto';
import { FinanceDuePolicyRecordDto } from './due-policy/finance-due-policy.dto';
import {
  FinanceFeeItemListQueryDto,
  FinanceFeeItemSupersedeDto,
  FinanceFeeItemCreateDto,
} from './fee-policy/finance-fee-item.dto';
import {
  FinanceLedgerAllocateDto,
  FinanceLedgerAllocationLineDto,
  FinanceLedgerAllocationListQueryDto,
} from './ledger/dto/ledger-allocation.dto';
import { FinanceLedgerAdjustmentListQueryDto } from './ledger/dto/ledger-credit.dto';
import {
  FinanceLedgerReversalRequestDto,
  FinanceLedgerUnwindLineDto,
} from './ledger/dto/ledger-reversal.dto';
import { FinanceObligationItemListQueryDto } from './obligations/finance-obligation-batch.dto';

describe('finance DTO coercion of query/body numbers', () => {
  it('coerces numeric strings so integer bounds apply, and leaves absent values undefined', () => {
    expect(
      plainToInstance(FinanceDisputeResolveDto, { expected_version: '3' })
        .expected_version,
    ).toBe(3);
    expect(
      plainToInstance(FinanceDisputeListQueryDto, { limit: '10' }).limit,
    ).toBe(10);
    const policy = plainToInstance(FinanceDuePolicyRecordDto, {
      expected_version: '2',
      grace_days: '5',
      notice_days: '7',
    });
    expect([
      policy.expected_version,
      policy.grace_days,
      policy.notice_days,
    ]).toEqual([2, 5, 7]);
    expect(
      plainToInstance(FinanceDuePolicyRecordDto, {}).grace_days,
    ).toBeUndefined();
    expect(
      plainToInstance(FinanceFeeItemCreateDto, { due_offset: '14' }).due_offset,
    ).toBe(14);
    expect(
      plainToInstance(FinanceFeeItemSupersedeDto, { expected_version: '4' })
        .expected_version,
    ).toBe(4);
    expect(
      plainToInstance(FinanceFeeItemListQueryDto, { limit: '20' }).limit,
    ).toBe(20);
    expect(
      plainToInstance(FinanceLedgerAllocationListQueryDto, { limit: '30' })
        .limit,
    ).toBe(30);
    expect(
      plainToInstance(FinanceLedgerAdjustmentListQueryDto, { limit: '40' })
        .limit,
    ).toBe(40);
    const items = plainToInstance(FinanceObligationItemListQueryDto, {
      cursor: '9',
      limit: '50',
    });
    // G4.2: the cursor is an opaque string (never coerced to a number); a
    // pre-G4.2 bare sequence is refused by the bound-cursor decoder.
    expect([items.cursor, items.limit]).toEqual(['9', 50]);
  });
});

describe('finance DTO nested line typing', () => {
  it('allocation lines and reversal unwind lines are instantiated as their own classes', () => {
    const alloc = plainToInstance(FinanceLedgerAllocateDto, {
      lines: [{}, {}],
    });
    expect(alloc.lines).toHaveLength(2);
    for (const l of alloc.lines)
      expect(l).toBeInstanceOf(FinanceLedgerAllocationLineDto);
    const rev = plainToInstance(FinanceLedgerReversalRequestDto, {
      unwind: [{}],
    });
    expect(rev.unwind?.[0]).toBeInstanceOf(FinanceLedgerUnwindLineDto);
  });
});
