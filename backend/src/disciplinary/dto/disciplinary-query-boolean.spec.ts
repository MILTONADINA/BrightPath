import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  DisciplinaryHearingsQueryDto,
  DisciplinarySanctionsQueryDto,
} from './disciplinary.dto';

describe.each([
  [DisciplinaryHearingsQueryDto, 'upcoming'],
  [DisciplinarySanctionsQueryDto, 'active'],
] as const)('%p boolean query flag', (cls, flag) => {
  const parse = (value: unknown) =>
    plainToInstance(cls, { [flag]: value }) as unknown as Record<
      string,
      unknown
    >;

  it('maps the query-string "true" to true and every other value to false (never truthy-by-accident)', () => {
    expect(parse('true')[flag]).toBe(true);
    expect(parse(true)[flag]).toBe(true);
    expect(parse('false')[flag]).toBe(false);
    expect(parse('1')[flag]).toBe(false);
    expect(parse('yes')[flag]).toBe(false);
  });

  it('the coerced flag passes boolean validation', () => {
    expect(validateSync(plainToInstance(cls, { [flag]: 'true' }))).toHaveLength(
      0,
    );
  });
});
