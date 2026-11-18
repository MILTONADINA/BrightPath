import 'reflect-metadata';
import { validateSync } from 'class-validator';
import {
  HasSinglePartName,
  singlePartNameVerdict,
  splitFullName,
} from './single-part-name.decorator';

describe('splitFullName', () => {
  it.each([
    ['', { given: '', family: '' }],
    ['   ', { given: '', family: '' }],
    ['Amina', { given: 'Amina', family: '' }],
    ['Amina Bello', { given: 'Amina', family: 'Bello' }],
    ['  Ngozi  Chidinma   Okafor ', { given: 'Ngozi', family: 'Okafor' }],
  ])('%j', (input, out) => {
    expect(splitFullName(input)).toEqual(out);
  });
});

describe('singlePartNameVerdict', () => {
  const create = { mode: 'create', given: 'g', family: 'f' } as const;
  const update = { mode: 'update', given: 'g', family: 'f' } as const;
  const full = { mode: 'full', given: 'name' } as const;
  const long = 'x'.repeat(101);

  it('full: single token is valid; blank, non-text and bad parts are not', () => {
    expect(singlePartNameVerdict({ name: 'Cher' }, full)).toEqual({ ok: true });
    expect(singlePartNameVerdict({ name: '   ' }, full)).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(singlePartNameVerdict({ name: 5 }, full)).toEqual({
      ok: false,
      reason: 'not_text',
    });
    expect(singlePartNameVerdict({ name: `A ${long}` }, full)).toEqual({
      ok: false,
      reason: 'too_long',
    });
  });
  it('create: one part suffices, none does not, bad part is reported', () => {
    expect(singlePartNameVerdict({ g: 'Amina' }, create).ok).toBe(true);
    expect(singlePartNameVerdict({ f: 'Bello' }, create).ok).toBe(true);
    expect(singlePartNameVerdict({ g: ' ', f: '' }, create)).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(singlePartNameVerdict({ g: 7, f: null }, create)).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(singlePartNameVerdict({ g: 'A\u0007B' }, create)).toEqual({
      ok: false,
      reason: 'control_character',
    });
  });
  it('update: only sent parts are checked', () => {
    expect(singlePartNameVerdict({}, update)).toEqual({ ok: true });
    expect(singlePartNameVerdict({ g: 'A' }, update).ok).toBe(true);
    expect(singlePartNameVerdict({ f: 'B' }, update).ok).toBe(true);
    expect(singlePartNameVerdict({ g: long }, update)).toEqual({
      ok: false,
      reason: 'too_long',
    });
    expect(singlePartNameVerdict({ f: long }, update)).toEqual({
      ok: false,
      reason: 'too_long',
    });
  });
  it('update: clearing family is allowed, clearing given needs a non-blank family', () => {
    expect(singlePartNameVerdict({ f: '' }, update)).toEqual({ ok: true });
    expect(singlePartNameVerdict({ g: '', f: 'Bello' }, update)).toEqual({
      ok: true,
    });
    expect(singlePartNameVerdict({ g: '' }, update)).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(singlePartNameVerdict({ g: ' ', f: '  ' }, update)).toEqual({
      ok: false,
      reason: 'empty',
    });
  });
  it('update: a non-text family is refused', () => {
    expect(singlePartNameVerdict({ f: 5 }, update)).toEqual({
      ok: false,
      reason: 'not_text',
    });
  });
  it('update: a family-less options object ignores the family key', () => {
    expect(
      singlePartNameVerdict(
        { g: 'A', f: long },
        { mode: 'update', given: 'g' },
      ),
    ).toEqual({ ok: true });
  });
});

describe('HasSinglePartName', () => {
  class CreateDto {
    @HasSinglePartName({ mode: 'create', given: 'given', family: 'family' })
    given?: string;
    family?: string;
  }
  class CustomDto {
    @HasSinglePartName({ mode: 'full', given: 'full' }, { message: 'nope' })
    full?: unknown;
  }
  it('passes with one name part', () => {
    expect(
      validateSync(Object.assign(new CreateDto(), { family: 'Bello' })),
    ).toEqual([]);
  });
  it('fails with the generic message and never echoes the value', () => {
    const errs = validateSync(Object.assign(new CreateDto(), { given: '   ' }));
    expect(errs).toHaveLength(1);
    const msg = Object.values(errs[0].constraints ?? {})[0];
    expect(msg).toMatch(/Enter at least one name/);
    expect(msg).not.toContain('   ');
  });
  it('lets callers override the message', () => {
    const errs = validateSync(Object.assign(new CustomDto(), { full: 3 }));
    expect(Object.values(errs[0].constraints ?? {})).toEqual(['nope']);
  });
});
