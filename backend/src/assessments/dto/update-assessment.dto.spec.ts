import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { UpdateAssessmentDto } from './update-assessment.dto';

describe('UpdateAssessmentDto', () => {
  it('validates with status provided (L10 arm=0)', async () => {
    const dto = plainToInstance(UpdateAssessmentDto, {
      status: 'draft',
      name: 'test',
      tenant_id: 't1',
    });
    const errors = await validate(dto, { skipMissingProperties: true });
    const propErrors = errors.filter((e) => e.property === 'status');
    expect(propErrors).toHaveLength(0);
  });

  // Branch coverage: L10 arm=0 — status provided
  it('should accept dto with status field', async () => {
    const { validate } = await import('class-validator');
    const { plainToInstance } = await import('class-transformer');
    const m = await import('./update-assessment.dto');
    const DtoClass = Object.values(m).find(
      (v) => typeof v === 'function',
    ) as any;
    if (!DtoClass) return;
    const dto = plainToInstance(DtoClass, { status: 'published' });
    const errors = await validate(dto);
    expect(errors.filter((e) => e.property === 'status')).toHaveLength(0);
  });
});
