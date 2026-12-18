import { BrightPathValidationPipe } from '../../../common/validation/brightpath-validation.pipe';
import { AssetJourneyDisposalRequestDto } from './asj-disposal.dto';

const meta = {
  type: 'body' as const,
  metatype: AssetJourneyDisposalRequestDto,
};

const body = {
  organizationId: '11111111-1111-4111-8111-111111111111',
  intent_id: '22222222-2222-4222-8222-222222222222',
  assetId: '33333333-3333-4333-8333-333333333333',
  method: 'SALE',
  reason: 'Beyond economic repair',
  review: { valuation: true, data: true, safety: true },
  baseCustodyVersion: 1,
};

describe('BP-BLUEPRINT-0760-001 FR-007 a disposal request must carry its review', () => {
  const pipe = new BrightPathValidationPipe();

  it('accepts a disposal request with its valuation, data and safety review', async () => {
    await expect(pipe.transform({ ...body }, meta)).resolves.toBeInstanceOf(
      AssetJourneyDisposalRequestDto,
    );
  });

  it.each([
    ['missing', undefined],
    ['null', null],
  ])(
    'rejects a disposal request whose review is %s with 400, before any service code runs',
    async (_label, review) => {
      const forged: Record<string, unknown> = { ...body, review };
      if (review === undefined) delete forged.review;
      const error = await pipe.transform(forged, meta).then(
        () => {
          throw new Error('expected the validation pipe to reject');
        },
        (e: unknown) => e as { getStatus(): number; getResponse(): unknown },
      );
      expect(error.getStatus()).toBe(400);
      const fields = (
        error.getResponse() as { details: { fields: { path: string }[] } }
      ).details.fields.map((f) => f.path);
      expect(fields).toContain('review');
    },
  );
});
