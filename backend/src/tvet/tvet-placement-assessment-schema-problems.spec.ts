import { assessmentSchemaProblems } from './tvet-placement-assessment-schema.helper';

const cat = (over: object = {}) => ({
  component_key: 'c1',
  label: 'Safety',
  scale_kind: 'categorical' as const,
  scale_values: ['pass', 'fail'],
  passing_values: ['pass'],
  required_roles: ['assessor'],
  ...over,
});
const num = (over: object = {}) => ({
  component_key: 'n1',
  label: 'Score',
  scale_kind: 'numeric' as const,
  scale_min: '0',
  scale_max: '100',
  passing_min: '50',
  required_roles: ['assessor'],
  ...over,
});
const problems = (...c: object[]) => assessmentSchemaProblems(c as never);

describe('assessmentSchemaProblems', () => {
  it('accepts a coherent categorical and numeric schema', () => {
    expect(problems(cat(), num())).toEqual([]);
  });

  it('reports every categorical contradiction', () => {
    expect(
      problems(
        cat({
          scale_values: ['a', 'a'],
          scale_min: '0',
          passing_min: '1',
          passing_values: ['z'],
          required_roles: ['x', 'x'],
        }),
      ),
    ).toEqual([
      'component c1: duplicate required role',
      'component c1: duplicate scale value',
      'component c1: numeric bounds on a categorical scale',
      'component c1: passing_min on a categorical scale',
      'component c1: passing value outside the scale',
    ]);
    expect(
      problems(cat({ scale_values: undefined, passing_values: undefined })),
    ).toEqual(['component c1: scale_values required']);
    expect(problems(cat({ scale_max: '3' }))).toEqual([
      'component c1: numeric bounds on a categorical scale',
    ]);
  });

  it('reports every numeric contradiction', () => {
    expect(problems(num({ scale_max: undefined }))).toEqual([
      'component n1: scale_min and scale_max required',
    ]);
    expect(problems(num({ scale_min: '100' }))).toEqual([
      'component n1: scale_min must be below scale_max',
    ]);
    expect(problems(num({ passing_min: '-1' }))).toEqual([
      'component n1: passing_min outside the scale',
    ]);
    expect(problems(num({ passing_min: '101' }))).toEqual([
      'component n1: passing_min outside the scale',
    ]);
    expect(problems(num({ passing_min: undefined }))).toEqual([]);
    expect(problems(num({ scale_values: ['a'] }))).toEqual([
      'component n1: label lists on a numeric scale',
    ]);
    expect(problems(num({ passing_values: ['a'] }))).toEqual([
      'component n1: label lists on a numeric scale',
    ]);
  });

  it('refuses duplicate keys and partial or non-100 weights', () => {
    expect(problems(cat(), cat())).toEqual(['component c1: duplicate key']);
    expect(problems(cat({ weight_percent: '100' }), num())).toEqual([
      'weights: every component or none must carry a weight',
    ]);
    expect(
      problems(cat({ weight_percent: '40' }), num({ weight_percent: '50' })),
    ).toEqual(['weights: sum is 90, not 100']);
    expect(
      problems(cat({ weight_percent: '40' }), num({ weight_percent: '60' })),
    ).toEqual([]);
  });
});
