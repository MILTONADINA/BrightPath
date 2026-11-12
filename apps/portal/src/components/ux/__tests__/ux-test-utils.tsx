/** Shared helpers for the feature 40 row tests (test-only). */
import { ThemeProvider } from '@mui/material/styles';
import { render, type RenderOptions, type RenderResult } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { createAppTheme } from '@/theme/muiTheme';
import type { UxEffectPreview } from '@/lib/ux/ux-effect-confirmation';

const theme = createAppTheme('light', undefined, 'ltr');

export function renderUx(ui: ReactElement, options?: RenderOptions): RenderResult {
  const Wrapper = ({ children }: { children: ReactNode }) => <ThemeProvider theme={theme}>{children}</ThemeProvider>;
  return render(ui, { wrapper: Wrapper, ...options });
}

/** jsdom has no layout: give one element a fixed box. */
export function sized(el: Element, width: number, height: number) {
  (el as HTMLElement).getBoundingClientRect = () =>
    ({ width, height, x: 0, y: 0, top: 0, left: 0, right: width, bottom: height, toJSON: () => ({}) }) as DOMRect;
}

export const DIGEST_1 = '1'.repeat(64);
export const DIGEST_2 = '2'.repeat(64);

export function previewFixture(over: Partial<UxEffectPreview> = {}): UxEffectPreview {
  return {
    subject_id: 'learner-2',
    subject_label: 'Amina',
    amount_minor: '150000',
    currency: 'KES',
    effect_kind: 'FEE_PAYMENT_REVERSAL',
    effect_label: 'Reverse payment',
    resource_version: 'v1',
    effect_digest: DIGEST_1,
    destructive_literal: 'REVERSE',
    ...over,
  };
}

/** An axios-shaped error carrying the canonical `{ error: { code } }` envelope. */
export function envelopeError(status: number, code: string, extra: Record<string, unknown> = {}) {
  return Object.assign(new Error(code), { response: { status, data: { success: false, error: { code, ...extra } } } });
}

/** An axios-shaped error for a sent request that got no answer. */
export function noAnswerError() {
  return Object.assign(new Error('timeout'), { request: {}, code: 'ECONNABORTED' });
}

export const hex = (n: number) => n.toString(16).padStart(64, '0');
