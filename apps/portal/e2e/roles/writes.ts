import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import { requireUuid } from '../seed/sql-literal';
import type { ApiOutcome } from './support';

/** Short random suffix: every record a write test creates is unique, so a re-run never collides with an earlier one. */
export const unique = (): string => randomUUID().slice(0, 8);

export function expect2xx(res: ApiOutcome, what: string): void {
  expect(res.status >= 200 && res.status < 300, `${what}: HTTP ${res.status} ${res.text.slice(0, 200)}`).toBe(true);
}

/** The id of a record a 2xx create answered with; anything but a UUID fails the test. */
export function createdId(res: ApiOutcome, what: string): string {
  expect2xx(res, what);
  let id: unknown;
  try {
    id = (JSON.parse(res.text) as { data?: { id?: unknown } }).data?.id;
  } catch {
    id = undefined; // a non-JSON body is not a created record
  }
  return requireUuid(`${what} id`, typeof id === 'string' ? id : undefined);
}

type Defer = (label: string, run: () => Promise<void>) => void;

/**
 * Run a write test and then undo what it created, newest first. A cleanup that
 * fails fails the test (a silent leftover would make the next run depend on
 * this one); when the body also failed, the body's failure is the one thrown.
 */
export async function withCleanup(body: (defer: Defer) => Promise<void>): Promise<void> {
  const cleanups: { label: string; run: () => Promise<void> }[] = [];
  let failure: Error | undefined;
  try {
    await body((label, run) => { cleanups.push({ label, run }); });
  } catch (error) {
    failure = error instanceof Error ? error : new Error(String(error));
  }
  const problems: string[] = [];
  for (const cleanup of cleanups.reverse()) {
    try {
      await cleanup.run();
    } catch (error) {
      problems.push(`${cleanup.label}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (failure) throw failure;
  expect(problems, 'cleanup of the records the test created').toEqual([]);
}
