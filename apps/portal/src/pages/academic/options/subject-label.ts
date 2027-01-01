import type { Item } from './OptionPicker';

export function subjectLabel(row: Item, code: string) {
  const name = row.subjectNames?.[row.subjects?.indexOf(code) ?? -1];
  return name && name !== code ? `${name} (${code})` : code;
}
