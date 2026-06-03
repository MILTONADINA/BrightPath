import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  SetupGradingSystemsDto,
  GradingSystemType,
} from './setup-grading-systems.dto';

describe('SetupGradingSystemsDto', () => {
  it('should pass with valid grading systems', async () => {
    const dto = plainToInstance(SetupGradingSystemsDto, {
      grading_systems: [{ system_type: GradingSystemType.PERCENTAGE }],
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
