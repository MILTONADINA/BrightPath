import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ListRubricsDto } from './list-rubrics.dto';

describe('ListRubricsDto', () => {
  it('coerces the string "true" to a boolean', () => {
    const dto = plainToInstance(ListRubricsDto, { activeOnly: 'true' });
    expect(dto.activeOnly).toBe(true);
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('keeps a real boolean true', () => {
    const dto = plainToInstance(ListRubricsDto, { activeOnly: true });
    expect(dto.activeOnly).toBe(true);
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('coerces any other value to false', () => {
    const dto = plainToInstance(ListRubricsDto, { activeOnly: 'false' });
    expect(dto.activeOnly).toBe(false);
    expect(validateSync(dto)).toHaveLength(0);
  });

  it('allows the param to be omitted', () => {
    const dto = plainToInstance(ListRubricsDto, {});
    expect(dto.activeOnly).toBeUndefined();
    expect(validateSync(dto)).toHaveLength(0);
  });
});
