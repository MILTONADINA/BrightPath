import { validate } from 'class-validator';
import { GradesUpdateAssessmentStatusDto } from './update-assessment-status.dto';

describe('GradesUpdateAssessmentStatusDto', () => {
  it.each(['draft', 'published', 'submitted', 'verified', 'released'])(
    'accepts canonical workflow state %s',
    async (status) => {
      const dto = Object.assign(new GradesUpdateAssessmentStatusDto(), {
        status,
      });
      await expect(validate(dto)).resolves.toHaveLength(0);
    },
  );

  it.each(['hod_verified', 'exam_verified', 'locked', ''])(
    'rejects fictional or unsupported state %s',
    async (status) => {
      const dto = Object.assign(new GradesUpdateAssessmentStatusDto(), {
        status,
      });
      expect(await validate(dto)).not.toHaveLength(0);
    },
  );
});
