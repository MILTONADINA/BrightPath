import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DecideLeaveDto } from './boarding-leave-review.dto';

const INTENT = '11111111-1111-4111-8111-111111111111';

describe('DecideLeaveDto conditional fields', () => {
  it('requires a reason only when the decision is REJECT', async () => {
    const dto = plainToInstance(DecideLeaveDto, {
      decision: 'REJECT',
      intent_id: INTENT,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('reason');
  });

  it('requires a custody snapshot only when the decision is APPROVE', async () => {
    const dto = plainToInstance(DecideLeaveDto, {
      decision: 'APPROVE',
      intent_id: INTENT,
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toContain('custody_snapshot_ref');
  });
});
