import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AssetPolicyListQueryDto } from './dto/asset-policy-versions.dto';
import { AssetStockModelPageQueryDto } from './dto/asset-stock-model.dto';
import {
  AssetEvidenceConditionEventDto,
  AssetEvidencePageQueryDto,
} from './dto/asset-evidence.dto';
import { AssetJourneyPageQueryDto } from './journeys/dto/asj-common.dto';
import {
  AssetJourneyDisposalRequestDto,
  AssetJourneyDisposalReviewDto,
} from './journeys/dto/asj-disposal.dto';
import {
  AssetJourneyWorkOrderDto,
  AssetJourneyWorkOrderPartDto,
} from './journeys/dto/asj-maintenance.dto';
import {
  AssetJourneyScanBatchDto,
  AssetJourneyScanItemDto,
} from './journeys/dto/asj-scan.dto';

async function errorsOn(cls: new () => object, plain: object, prop: string) {
  const errors = await validate(plainToInstance(cls, plain) as object);
  return errors.filter((e) => e.property === prop);
}

describe('asset DTO wire transforms', () => {
  it('coerces policy list query integers and rejects out-of-range ones', async () => {
    const q = plainToInstance(AssetPolicyListQueryDto, {
      limit: '10',
      afterVersion: '3',
    });
    expect(q.limit).toBe(10);
    expect(q.afterVersion).toBe(3);
    expect(
      await errorsOn(AssetPolicyListQueryDto, { limit: '101' }, 'limit'),
    ).toHaveLength(1);
    expect(
      await errorsOn(
        AssetPolicyListQueryDto,
        { afterVersion: '-1' },
        'afterVersion',
      ),
    ).toHaveLength(1);
  });

  it('coerces page limits on stock-model, evidence and journey queries', async () => {
    expect(
      plainToInstance(AssetStockModelPageQueryDto, { limit: '5' }).limit,
    ).toBe(5);
    expect(
      plainToInstance(AssetEvidencePageQueryDto, { limit: '6' }).limit,
    ).toBe(6);
    expect(
      plainToInstance(AssetJourneyPageQueryDto, { limit: '7' }).limit,
    ).toBe(7);
    expect(
      await errorsOn(AssetStockModelPageQueryDto, { limit: '0' }, 'limit'),
    ).toHaveLength(1);
  });

  it('requires a location only when no condition is given (an empty event is refused)', async () => {
    expect(
      await errorsOn(AssetEvidenceConditionEventDto, {}, 'location'),
    ).not.toHaveLength(0);
    expect(
      await errorsOn(
        AssetEvidenceConditionEventDto,
        { condition: 'fair' },
        'location',
      ),
    ).toHaveLength(0);
    expect(
      await errorsOn(
        AssetEvidenceConditionEventDto,
        { location: 'Lab 2' },
        'location',
      ),
    ).toHaveLength(0);
  });

  it('builds nested review, parts and scan items so their rules are enforced', async () => {
    const disposal = plainToInstance(AssetJourneyDisposalRequestDto, {
      review: { valuation: true, data: 'yes', safety: true },
    });
    expect(disposal.review).toBeInstanceOf(AssetJourneyDisposalReviewDto);
    const dErr = (await validate(disposal)).find(
      (e) => e.property === 'review',
    );
    expect(dErr?.children?.map((c) => c.property)).toContain('data');

    const wo = plainToInstance(AssetJourneyWorkOrderDto, {
      parts: [{ name: '', quantity: '1', unit: 'pc' }],
    });
    expect(wo.parts[0]).toBeInstanceOf(AssetJourneyWorkOrderPartDto);
    expect(
      (await validate(wo)).find((e) => e.property === 'parts'),
    ).toBeDefined();

    const batch = plainToInstance(AssetJourneyScanBatchDto, {
      items: [{ schemaVersion: 0 }],
    });
    expect(batch.items[0]).toBeInstanceOf(AssetJourneyScanItemDto);
    expect(
      (await validate(batch)).find((e) => e.property === 'items'),
    ).toBeDefined();
  });
});
