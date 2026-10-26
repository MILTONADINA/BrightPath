import { normalizeMaterialVisibility } from './lms-material-visibility';

describe('normalizeMaterialVisibility', () => {
  it.each([
    ['public', 'public'],
    ['students_only', 'students_only'],
    ['draft', 'draft'],
    ['private', 'draft'],
    [null, 'students_only'],
    [undefined, 'students_only'],
    ['', 'students_only'],
    ['something-else', 'students_only'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeMaterialVisibility(input)).toBe(expected);
  });
});
