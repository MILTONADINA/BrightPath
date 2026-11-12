// Shared fixtures for the feature 45 directory screen tests (FR-001..FR-004,
// US-45.1..US-45.3). Not a test file itself. Authored, not run this round
// (owner order 2026-11-10).

import { render, type RenderResult } from '@testing-library/react';
import { AlumniDirectorySearch } from '@/pages/alumni/directory/AlumniDirectorySearch';

export const PROFILE_A = '11111111-1111-4111-8111-111111111111';
export const PROFILE_B = '22222222-2222-4222-8222-222222222222';

export function entry(profileId: string, fields: Record<string, string | null>) {
  return { profileId, fields };
}

export function page(rows: ReturnType<typeof entry>[], disclosed = true, nextCursor: string | null = null) {
  return { data: { data: rows, disclosed, nextCursor } };
}

export function count(value: number | null, disclosed = value !== null) {
  return { data: { disclosed, count: value } };
}

export function httpError(status: number, code: string) {
  return { isAxiosError: true, response: { status, data: { error: { code, message: 'raw server text' } } } };
}

export function networkError() {
  return { isAxiosError: true, message: 'Network Error' };
}

type Getter = (url: string, cfg?: { params?: unknown }) => unknown;

/** Route GET calls by URL: search, count and lookup. */
export function routeGets(
  get: { mockImplementation: (fn: Getter) => unknown },
  answers: { search?: () => unknown; count?: () => unknown; lookup?: () => unknown },
) {
  get.mockImplementation((url: string) => {
    const pick =
      url === '/alumni/directory'
        ? answers.search
        : url === '/alumni/directory/count'
          ? answers.count
          : answers.lookup;
    if (!pick) return Promise.reject(networkError());
    try {
      return Promise.resolve(pick());
    } catch (e) {
      return Promise.reject(e);
    }
  });
}

export function rejectWith(error: unknown) {
  return () => {
    throw error;
  };
}

/** The params a call sent, as a plain query string. */
export function sentQuery(call: unknown[]): string {
  const cfg = call[1] as { params?: unknown } | undefined;
  const p = cfg?.params;
  if (p instanceof URLSearchParams) return p.toString();
  return new URLSearchParams(p as Record<string, string>).toString();
}

export function renderDirectory(): RenderResult {
  return render(<AlumniDirectorySearch />);
}
