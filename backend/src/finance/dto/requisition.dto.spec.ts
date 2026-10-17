import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateRequisitionDto } from './requisition.dto';

const build = (estimatedCost: unknown) =>
  plainToInstance(CreateRequisitionDto, {
    client_request_id: '11111111-1111-4111-8111-111111111111',
    title: 'Books',
    category: 'supplies',
    priority: 'normal',
    estimated_cost: estimatedCost,
  });

describe('CreateRequisitionDto exact money', () => {
  it('accepts a bounded exact decimal string', async () => {
    await expect(validate(build('5000.25'))).resolves.toHaveLength(0);
  });

  it.each([1e-7, '1e-7', 5000, '0.001', '-1.00', '10000000.01'])(
    'rejects %p deterministically without throwing',
    async (value) => {
      await expect(validate(build(value))).resolves.not.toHaveLength(0);
    },
  );
});
