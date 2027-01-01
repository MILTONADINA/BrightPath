export type LineForm = { label: string; min: string; max: string; value: string };
export type RuleKey = 'institution_multiplier' | 'multi_school' | 'annual_prepay';
/** The levels the plan builder offers. */
export const LEVELS = ['primary', 'secondary', 'university', 'vocational'];
export const emptyLine = (): LineForm => ({ label: '', min: '', max: '', value: '' });

const whole = (text: string) => /^\d{1,9}$/.test(text);

/** Which fields one line of this record carries. */
export function lineShape(record: RuleKey | 'parameter') {
  return {
    level: record === 'institution_multiplier',
    range: record === 'parameter' || record === 'multi_school',
    many: record !== 'annual_prepay',
    value:
      record === 'parameter'
        ? 'Price per unit'
        : record === 'institution_multiplier'
          ? 'Factor'
          : 'Discount percent',
  };
}

export function lineReady(record: RuleKey | 'parameter', line: LineForm) {
  const shape = lineShape(record);
  return (
    /^\d+(\.\d+)?$/.test(line.value.trim()) &&
    (!shape.level || !!line.label) &&
    (!shape.range || (whole(line.min) && whole(line.max)))
  );
}

export function toLine(record: RuleKey | 'parameter', line: LineForm) {
  const shape = lineShape(record);
  return {
    ...(shape.level ? { label: line.label } : {}),
    ...(shape.range ? { min_units: Number(line.min), max_units: Number(line.max) } : {}),
    ...(record === 'parameter' ? { amount: line.value.trim() } : { rate: line.value.trim() }),
  };
}
