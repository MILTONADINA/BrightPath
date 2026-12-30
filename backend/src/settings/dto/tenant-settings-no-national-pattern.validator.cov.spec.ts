import { validate } from 'class-validator';
import { NoNationalContactPattern } from './tenant-settings-no-national-pattern.validator';

class Sample {
  @NoNationalContactPattern()
  settings: unknown;
}

describe('NoNationalContactPattern', () => {
  it('accepts a plain object and explains a non-object', async () => {
    const ok = new Sample();
    ok.settings = { theme: 'calm' };
    expect(await validate(ok)).toEqual([]);
    const bad = new Sample();
    bad.settings = ['phone'];
    const errors = await validate(bad);
    expect(errors[0].constraints?.noNationalContactPattern).toContain(
      'SETTINGS_NOT_AN_OBJECT',
    );
  });
});
