import { ClassConstructor, plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateFeePolicyDto, UpdateFeePolicyDto } from './fee-policy.dto';

const ACADEMIC_YEAR_ID = '22222222-2222-4222-8222-222222222222';

const errorsFor = async <T extends object>(
  cls: ClassConstructor<T>,
  body: object,
) => validate(plainToInstance(cls, body));

describe('fee policy DTO validation', () => {
  it('accepts a create body with a real name', async () => {
    const errors = await errorsFor(CreateFeePolicyDto, {
      name: 'Term 1',
      academic_year_id: ACADEMIC_YEAR_ID,
    });
    expect(errors).toEqual([]);
  });

  it('rejects a whitespace-only name on create (the database would refuse it as a 500)', async () => {
    const errors = await errorsFor(CreateFeePolicyDto, {
      name: '   ',
      academic_year_id: ACADEMIC_YEAR_ID,
    });
    expect(errors.map((error) => error.property)).toContain('name');
  });

  it('rejects a whitespace-only name on update', async () => {
    const errors = await errorsFor(UpdateFeePolicyDto, {
      name: '\t',
      expected_revision: 1,
    });
    expect(errors.map((error) => error.property)).toContain('name');
  });

  it('rejects a currency that is not three uppercase letters', async () => {
    const errors = await errorsFor(UpdateFeePolicyDto, {
      currency: 'kes',
      expected_revision: 1,
    });
    expect(errors.map((error) => error.property)).toContain('currency');
  });

  it('requires expected_revision on update (optimistic concurrency)', async () => {
    const errors = await errorsFor(UpdateFeePolicyDto, { name: 'Term 2' });
    expect(errors.map((error) => error.property)).toContain(
      'expected_revision',
    );
  });
});
