import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { SaveGradesDto } from './save-grades.dto';

describe('SaveGradesDto', () => {
  it('should pass with valid grades', async () => {
    const dto = plainToInstance(SaveGradesDto, {
      grades: [{ student_id: 's1', marks: 85 }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
