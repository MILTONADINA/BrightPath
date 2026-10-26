import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ReviewLibraryLossDto } from './library-circulation.dto';

/**
 * A CORRECT review must name the corrected kind: the DTO declares it, so the
 * 400 comes from validation and not only from the service's late refusal.
 */
describe('ReviewLibraryLossDto.corrected_kind', () => {
  const base = {
    intent_id: '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f',
    expected_version: 1,
    notes: 'checked',
  };
  const problems = async (body: Record<string, unknown>) =>
    (
      await validate(
        plainToInstance(ReviewLibraryLossDto, { ...base, ...body }),
      )
    )
      .map((e) => e.property)
      .sort();

  it('requires corrected_kind when the decision is CORRECT', async () => {
    expect(await problems({ decision: 'CORRECT' })).toEqual(['corrected_kind']);
    expect(
      await problems({ decision: 'CORRECT', corrected_kind: 'DAMAGED' }),
    ).toEqual([]);
  });

  it('does not require it for CONFIRM, but validates it when present', async () => {
    expect(await problems({ decision: 'CONFIRM' })).toEqual([]);
    expect(
      await problems({ decision: 'CONFIRM', corrected_kind: 'NOPE' }),
    ).toEqual(['corrected_kind']);
  });
});
