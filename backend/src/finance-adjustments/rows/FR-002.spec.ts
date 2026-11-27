import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FinanceAdjustmentsRecordSettlementDto } from '../dto/finance-adjustments-settlement.dto';
import { FinanceAdjustmentsReportQueryDto } from '../dto/finance-adjustments-report.dto';
import { boundedLimit } from '../finance-adjustments-scope.helper';
import { settlementDto } from './row-fixtures';

async function errors(cls: new () => object, body: object) {
  return validate(plainToInstance(cls, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

describe('FR-002 validated DTOs with bounded lengths and closed vocabularies', () => {
  it('accepts a well-formed settlement', async () => {
    expect(
      await errors(FinanceAdjustmentsRecordSettlementDto, settlementDto()),
    ).toHaveLength(0);
  });

  it.each([
    ['kind outside the closed vocabulary', { kind: 'mpesa' }],
    ['oversized reference', { reference: 'R'.repeat(65) }],
    ['non-decimal amount', { amount: '1e5' }],
    ['unknown currency', { currency: 'XXX' }],
    ['non-uuid intent', { intent_id: 'abc' }],
  ])('rejects %s', async (_label, patch) => {
    expect(
      (
        await errors(
          FinanceAdjustmentsRecordSettlementDto,
          settlementDto(patch),
        )
      ).length,
    ).toBeGreaterThan(0);
  });

  it('rejects client-supplied scope fields (forbidNonWhitelisted)', async () => {
    const errs = await errors(
      FinanceAdjustmentsRecordSettlementDto,
      settlementDto({ tenant_id: 'x', organization_id: 'y' }),
    );
    expect(errs.map((e) => e.property)).toEqual(
      expect.arrayContaining(['tenant_id', 'organization_id']),
    );
  });

  it('bounds list pages to at most 100', async () => {
    expect(boundedLimit(1000)).toBe(100);
    expect(boundedLimit(undefined)).toBe(25);
    expect(
      (await errors(FinanceAdjustmentsReportQueryDto, { limit: 101 })).length,
    ).toBeGreaterThan(0);
  });
});
