import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { SignupsQueryDto } from './signups-query.dto';

const errorsFor = async (days?: string) =>
  validate(
    plainToInstance(SignupsQueryDto, days === undefined ? {} : { days }),
  );

describe('SignupsQueryDto', () => {
  it.each(['0', '-5', '367', '99999999999', '1.5', 'abc'])(
    'rejects days=%s',
    async (days) => {
      expect(await errorsFor(days)).toHaveLength(1);
    },
  );

  it.each([undefined, '1', '30', '366'])('accepts days=%s', async (days) => {
    expect(await errorsFor(days)).toEqual([]);
  });
});
