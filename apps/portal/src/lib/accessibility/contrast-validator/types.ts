export interface ContrastResult {
  /** Whether the contrast ratio meets WCAG 2.1 AA standards */
  passes: boolean;
  /** The calculated contrast ratio */
  ratio: number;
  /** Required ratio for the context */
  required: number;
  /** Human-readable message about the result */
  message: string;
  /** Suggested color that meets requirements (if applicable) */
  suggestion?: string;
  /** Whether this is a critical violation (fails normal text) */
  isCritical: boolean;
}

export type _ColorFormat = 'hex' | 'hsl' | 'rgb';

export interface ParsedColor {
  r: number;
  g: number;
  b: number;
}

export type ContrastContext = 'normal' | 'large' | 'ui';
