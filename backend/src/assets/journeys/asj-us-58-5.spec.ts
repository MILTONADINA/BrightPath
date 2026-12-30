import { Prisma } from '@prisma/client';
import { ErrorCode } from '../../common/errors/error-codes';
import { partitionByCurrency, registerState } from './asj-reports.helper';
import { assertClassActivatedFor } from './asj-class-activation.helper';
import { AssetJourneyCustodyReportService } from './asj-reports-custody.service';
import { AssetJourneyReportsService } from './asj-reports.service';
import { SCHOOL, SCOPE, makeFakePrisma } from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AssetJourneyReportQueryDto } from './dto/asj-reports.dto';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));
import { resolveJourneyScope } from './asj-context.helper';

describe('US-58.5 report exact cohorts and require real operating inputs', () => {
  it('a school with a disposed asset and two currencies gets rows for both states and per-currency totals', () => {
    expect([
      registerState('disposed', false),
      registerState('in_use', false),
    ]).toEqual(['DISPOSED', 'ACTIVE']);
    const { partitions } = partitionByCurrency([
      {
        purchase_currency: 'GHS',
        _count: { _all: 1 },
        _sum: { purchase_price: new Prisma.Decimal('10') },
      },
      {
        purchase_currency: 'NGN',
        _count: { _all: 1 },
        _sum: { purchase_price: new Prisma.Decimal('10') },
      },
    ]);
    expect(partitions.map((p) => p.currency)).toEqual(['GHS', 'NGN']);
    expect(partitions).not.toContainEqual(
      expect.objectContaining({ recordedCost: '20.0000' }),
    );
  });

  it('activating a class without scanner inputs blocks the dependent operation', () => {
    expect(() =>
      assertClassActivatedFor({ device_network: 'lan' }, 'scan'),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_CLASS_INPUTS_MISSING }),
    );
  });

  describe('Scenario: Reports keep disposed and missing assets and separate currencies', () => {
    beforeEach(() =>
      (resolveJourneyScope as jest.Mock).mockReset().mockResolvedValue(SCOPE),
    );

    it('the custody cohort keeps disposed and missing assets with their states and explicit missing values', async () => {
      const prisma = makeFakePrisma();
      prisma.assets.findMany.mockResolvedValue([
        {
          id: 'd1',
          status: 'disposed',
          location: 'Yard',
          assigned_to: null,
          custody_version: 3,
        },
        {
          id: 'm1',
          status: 'lost',
          location: null,
          assigned_to: null,
          custody_version: 1,
        },
      ]);
      prisma.assets.count.mockResolvedValue(2);
      const out = await new AssetJourneyCustodyReportService(
        prisma as unknown as PrismaService,
      ).custody(SCOPE.actorId, { organizationId: SCHOOL });
      expect(out.data.map((r) => [r.id, r.state])).toEqual([
        ['d1', 'DISPOSED'],
        ['m1', 'MISSING'],
      ]);
      expect(out.data[1].missing).toEqual(['location']);
      expect(out.completeness.rowsWithMissingFields).toBe(1);
    });

    it('an unauthorized identity field is denied, not stripped, and nothing is read', async () => {
      const prisma = makeFakePrisma();
      const reports = new AssetJourneyReportsService(
        prisma as unknown as PrismaService,
      );
      await expect(
        reports.register(SCOPE.actorId, {
          organizationId: SCHOOL,
          fields: ['holderEmail', 'assetCode'],
        }),
      ).rejects.toMatchObject({
        code: ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
        response: expect.objectContaining({
          details: expect.objectContaining({ fields: ['holderEmail'] }),
        }),
      });
      expect(resolveJourneyScope).not.toHaveBeenCalled();
      expect(prisma.assets.findMany).not.toHaveBeenCalled();
      expect(prisma.assets.count).not.toHaveBeenCalled();
    });

    it('a field outside the closed allowlist fails validation', async () => {
      const dto = plainToInstance(AssetJourneyReportQueryDto, {
        organizationId: SCHOOL,
        fields: 'assetCode,nationalId',
      });
      const errors = await validate(dto);
      expect(errors.map((e) => e.property)).toContain('fields');
      const ok = plainToInstance(AssetJourneyReportQueryDto, {
        organizationId: SCHOOL,
        fields: 'assetCode,holderName',
      });
      expect(ok.fields).toEqual(['assetCode', 'holderName']);
      expect(await validate(ok)).toEqual([]);
    });

    it('the stock report is no longer a dependency-missing denial: identity fields still deny first', async () => {
      (resolveJourneyScope as jest.Mock).mockClear();
      const groupBy = jest.fn();
      await expect(
        new AssetJourneyReportsService({
          stock_movements: { groupBy },
        } as unknown as PrismaService).stock(SCOPE.actorId, {
          organizationId: SCHOOL,
          fields: ['holderName'],
        }),
      ).rejects.toMatchObject({
        code: ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
      });
      expect(groupBy).not.toHaveBeenCalled();
      expect(resolveJourneyScope).not.toHaveBeenCalled();
    });
  });
});
