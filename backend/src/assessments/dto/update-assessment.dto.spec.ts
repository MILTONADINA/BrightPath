import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateAssessmentDto } from './update-assessment.dto';

describe('UpdateAssessmentDto', () => {
  it('validates with status provided (L10 arm=0)', async () => {
    const dto = plainToInstance(UpdateAssessmentDto, { status: 'draft', name: 'test', tenant_id: 't1' });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter(e => e.property === 'status');
    expect(propErrors).toHaveLength(0);
  });

});
