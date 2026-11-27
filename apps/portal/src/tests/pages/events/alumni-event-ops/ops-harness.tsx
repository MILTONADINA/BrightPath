/**
 * Shared harness for the feature 48 operator-view row tests. Each test file
 * mocks `@/lib/api/backendApi` itself (vi.mock is hoisted per file) and uses
 * these helpers to render a tab inside a stateful operations context.
 */
import { useCallback, useState, type ReactNode } from 'react';
import { expect } from 'vitest';
import { render, type RenderResult } from '@testing-library/react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { toHaveNoViolations } from 'jest-axe';

import { axe } from '@/tests/a11y/axe-helper';
import { AlumniEventOpsProvider } from '@/pages/events/alumni-event-ops/ops-shared';
import type {
  AlumniEventOpsCapability,
  AlumniEventOpsOperation,
} from '@/pages/events/alumni-event-ops/capabilities';

expect.extend(toHaveNoViolations);

export const EVENT_ID = '11111111-1111-4111-8111-111111111111';
export const ORG_ID = '22222222-2222-4222-8222-222222222222';
export const PARTICIPANT_ID = '33333333-3333-4333-8333-333333333333';
export const CHECK_IN_ID = '44444444-4444-4444-8444-444444444444';
export const CORRECTION_ID = '55555555-5555-4555-8555-555555555555';
export const PUBLICATION_ID = '66666666-6666-4666-8666-666666666666';
export const MEDIA_ID = '77777777-7777-4777-8777-777777777777';
export const THANKS_ID = '88888888-8888-4888-8888-888888888888';
export const EVENT_VERSION = 3;

export const NO_PERMISSIONS = { media: false, feedback: false, messaging: false } as const;

function Harness({ capabilities, children }: { capabilities: AlumniEventOpsCapability[]; children: ReactNode }) {
  const [disabledOps, setDisabled] = useState<ReadonlySet<AlumniEventOpsOperation>>(new Set());
  const markDisabled = useCallback(
    (op: AlumniEventOpsOperation) => setDisabled((prev) => new Set([...prev, op])),
    [],
  );
  return (
    <AlumniEventOpsProvider
      value={{
        eventId: EVENT_ID,
        organizationId: ORG_ID,
        eventVersion: EVENT_VERSION,
        capabilities: new Set(capabilities),
        disabledOps,
        markDisabled,
      }}
    >
      {children}
    </AlumniEventOpsProvider>
  );
}

export function renderInOps(ui: ReactNode, capabilities: AlumniEventOpsCapability[]): RenderResult {
  return render(
    <ThemeProvider theme={createTheme()}>
      <Harness capabilities={capabilities}>{ui}</Harness>
    </ThemeProvider>,
  );
}

/** A rejected axios-like error carrying the canonical `{ error: { code } }` envelope. */
export function envelopeError(code: string, details: Record<string, unknown> | null = null) {
  return { isAxiosError: true, response: { data: { success: false, data: null, error: { code, message: code, details } } } };
}

/** A transport failure with no envelope: the outcome is indeterminate. */
export function transportError() {
  return { isAxiosError: true, message: 'Network Error', response: undefined };
}

export function ok<T>(data: T) {
  return { data };
}

type PostMock = { mock: { calls: unknown[][] } };

/** The [path, body, config] of the n-th backendApi.post call. */
export function postCall(post: PostMock, index = 0) {
  const [path, body, config] = post.mock.calls[index] as [
    string,
    Record<string, unknown>,
    { headers: Record<string, string> },
  ];
  return { path, body, headers: config.headers };
}

/** Every mutation carries Idempotency-Key equal to the body intent_id, plus the leaf school. */
export function expectIdempotent(post: PostMock, index = 0) {
  const { body, headers } = postCall(post, index);
  expect(typeof body.intent_id).toBe('string');
  expect(headers['Idempotency-Key']).toBe(body.intent_id);
  expect(body.organization_id).toBe(ORG_ID);
}

export async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe(container);
  expect(results).toHaveNoViolations();
}

export function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}
