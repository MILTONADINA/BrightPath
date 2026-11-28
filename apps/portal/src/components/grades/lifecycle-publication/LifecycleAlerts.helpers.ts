export function formatGradeValue(value: string | null, maxValue?: string | null): string {
  if (value === null || value === undefined) return 'Not entered';
  return maxValue ? `${value} / ${maxValue}` : value;
}
