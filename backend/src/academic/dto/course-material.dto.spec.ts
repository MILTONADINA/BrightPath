import { validate } from 'class-validator';
import { MATERIAL_TYPES } from '../../lms/dto/create-course-material.dto';
import { AcademicCreateCourseMaterialDto } from './course-material.dto';

describe('AcademicCreateCourseMaterialDto category contract', () => {
  it.each(MATERIAL_TYPES)(
    'accepts the canonical material category %s',
    async (category) => {
      const dto = Object.assign(new AcademicCreateCourseMaterialDto(), {
        title: 'Algebra guide',
        category,
      });

      await expect(validate(dto)).resolves.toHaveLength(0);
    },
  );

  it.each(['ebook', 'presentation', 'worksheet', ''])(
    'rejects out-of-vocabulary material category %s',
    async (category) => {
      const dto = Object.assign(new AcademicCreateCourseMaterialDto(), {
        title: 'Algebra guide',
        category,
      });

      expect(await validate(dto)).not.toHaveLength(0);
    },
  );
});
