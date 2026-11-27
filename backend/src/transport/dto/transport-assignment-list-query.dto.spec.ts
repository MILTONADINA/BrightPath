import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TransportAssignmentListQueryDto } from './transport.dto';

const ID = '11111111-1111-4111-8111-111111111111';

async function errorsFor(raw: Record<string, unknown>) {
  const errors = await validate(
    plainToInstance(TransportAssignmentListQueryDto, raw),
  );
  return errors.map((e) => e.property);
}

describe('TransportAssignmentListQueryDto', () => {
  it('accepts an empty query and a full valid one', async () => {
    expect(await errorsFor({})).toEqual([]);
    expect(
      await errorsFor({
        routeId: ID,
        studentId: ID,
        active: 'false',
        page: '2',
        limit: '100',
      }),
    ).toEqual([]);
  });

  it('rejects limit above 100 and below 1', async () => {
    expect(await errorsFor({ limit: '101' })).toEqual(['limit']);
    expect(await errorsFor({ limit: '0' })).toEqual(['limit']);
  });

  it('rejects a page above 100000 and accepts exactly 100000', async () => {
    expect(await errorsFor({ page: '100001' })).toEqual(['page']);
    expect(await errorsFor({ page: '100000' })).toEqual([]);
  });

  it('rejects a non-numeric page and page 0', async () => {
    expect(await errorsFor({ page: 'abc' })).toEqual(['page']);
    expect(await errorsFor({ page: '0' })).toEqual(['page']);
  });

  it('validates the enum and the ids', async () => {
    expect(await errorsFor({ active: 'maybe' })).toEqual(['active']);
    expect(await errorsFor({ routeId: 'x', studentId: 'y' })).toEqual([
      'routeId',
      'studentId',
    ]);
  });
});
