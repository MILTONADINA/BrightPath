import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ProposeExamSeatPlanDto } from './university-exam-seat-plan.dto';
import { MAX_PLAN_INVIGILATORS } from '../university-exam-seat-plan.helper';

const PROPOSAL_INTENT = '6f1c2b1e-3d4a-4b5c-8d6e-7f8091a2b3c4';

async function errorsFor(invigilators: number) {
  const dto = plainToInstance(ProposeExamSeatPlanDto, {
    intent_id: PROPOSAL_INTENT,
    invigilators_required: invigilators,
  });
  return validate(dto);
}

describe('FR-015 seat plan proposal DTO bound', () => {
  it('accepts the maximum named by MAX_PLAN_INVIGILATORS', async () => {
    expect(await errorsFor(MAX_PLAN_INVIGILATORS)).toHaveLength(0);
  });

  it('refuses one invigilator above the helper maximum', async () => {
    const errors = await errorsFor(MAX_PLAN_INVIGILATORS + 1);
    expect(errors.map((e) => e.property)).toEqual(['invigilators_required']);
  });

  it('refuses zero invigilators', async () => {
    const errors = await errorsFor(0);
    expect(errors.map((e) => e.property)).toEqual(['invigilators_required']);
  });
});
