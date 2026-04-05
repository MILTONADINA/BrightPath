import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ApproveGradeDto, VoidAssessmentDto } from './grades-misc.dto';

describe('ApproveGradeDto', () => {
  it('should pass with boolean approved', async () => {
    const dto = plainToInstance(ApproveGradeDto, { approved: true });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});

describe('VoidAssessmentDto', () => {
  it('should fail without reason', async () => {
    const dto = plainToInstance(VoidAssessmentDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});
