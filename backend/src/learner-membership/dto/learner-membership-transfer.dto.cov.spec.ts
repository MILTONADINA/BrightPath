import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LearnerMembershipTransferOpenDto } from './learner-membership-transfer.dto';

const INTENT = '00000000-0000-4000-8000-0000000000c1';
const LEARNER = '00000000-0000-4000-8000-0000000000d1';

describe('transfer open dto', () => {
  it('requires a learner only for a transfer out', () => {
    const inbound = plainToInstance(LearnerMembershipTransferOpenDto, {
      direction: 'in',
      counterpart_ref: 'school-b',
      intent_id: INTENT,
    });
    expect(validateSync(inbound).map((error) => error.property)).not.toContain(
      'learner_id',
    );
    const outbound = plainToInstance(LearnerMembershipTransferOpenDto, {
      direction: 'out',
      counterpart_ref: 'school-b',
      intent_id: INTENT,
      learner_id: LEARNER,
    });
    expect(validateSync(outbound)).toHaveLength(0);
    expect(outbound.learner_id).toBe(LEARNER);
  });
});
