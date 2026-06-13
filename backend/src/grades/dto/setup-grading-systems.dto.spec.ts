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

  it('R11-08: rejects an empty grading_systems array (@ArrayMinSize(1))', async () => {
    const dto = plainToInstance(SetupGradingSystemsDto, {
      grading_systems: [],
    });
    const errors = await validate(dto);
    const arrErr = errors.find((e) => e.property === 'grading_systems');
    expect(arrErr?.constraints).toHaveProperty('arrayMinSize');
  });

  it('R11-08: rejects an over-sized grading_systems array (@ArrayMaxSize(50))', async () => {
    const grading_systems = Array.from({ length: 51 }, () => ({
      system_type: GradingSystemType.PERCENTAGE,
    }));
    const dto = plainToInstance(SetupGradingSystemsDto, { grading_systems });
    const errors = await validate(dto);
    const arrErr = errors.find((e) => e.property === 'grading_systems');
    expect(arrErr?.constraints).toHaveProperty('arrayMaxSize');
  });
});
