export interface FormField {
  name: string;
  label: string;
  type?: 'text' | 'lines' | 'number' | 'datetime' | 'select' | 'multiselect';
  options?: { value: string; label: string }[];
  optional?: boolean;
  maxLength?: number;
  helperText?: string;
}

export type FormValues = Record<string, string>;

/** Multiselect values are comma joined; lines are newline separated. */
export const listValue = (value: string | undefined, separator: ',' | '\n' = ',') =>
  (value ?? '')
    .split(separator)
    .map((part) => part.trim())
    .filter(Boolean);

export const instantValue = (value: string) => new Date(value).toISOString();
