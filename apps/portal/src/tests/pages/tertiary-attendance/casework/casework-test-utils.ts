/** Shared helpers for the feature 86 casework panel tests. */
import { fireEvent, screen } from '@testing-library/react';

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Matches an MUI label with or without its required asterisk. */
export const label = (text: string) => new RegExp(`^${escape(text)}(\\s*\\*)?$`);

export function fill(text: string, value: string) {
  fireEvent.change(screen.getByLabelText(label(text)), { target: { value } });
}

export const UUID = {
  a: '11111111-1111-4111-8111-111111111111',
  b: '22222222-2222-4222-8222-222222222222',
  c: '33333333-3333-4333-8333-333333333333',
  d: '44444444-4444-4444-8444-444444444444',
  e: '55555555-5555-4555-8555-555555555555',
};

/** An axios-shaped rejection carrying the canonical error envelope. */
export function apiError(code: string, requestId?: string) {
  return {
    response: {
      status: 418, // never used: clients discriminate by code
      data: { success: false, data: null, error: { code, message: 'x' } },
      headers: requestId ? { 'x-request-id': requestId } : {},
    },
  };
}

export const emptyMeta = { limit: 25, hasMore: false, nextCursor: null };
