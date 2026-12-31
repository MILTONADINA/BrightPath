/** b1229 AC-8: the corrections page now chooses its source payment from the recorded payments. */
import type { ReactNode } from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { IDS, report } from '@/tests/features/feature-18/fr-007-fixtures';

/** A recorded-payments page listing each of `ids`. */
export const listedSources = (...ids: string[]) =>
  report({
    rows: (ids.length ? ids : [IDS.settlement]).map((id, n) => ({
      ...report().rows[0],
      settlement_id: id,
      reference: `RCPT-${n + 1}`,
    })),
    next_cursor: null,
  });

export function WithQueries({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {children}
    </QueryClientProvider>
  );
}

export const sourceField = () => screen.getByLabelText(/^Payment to correct/);

/** Waits for the payment to be listed, then chooses it. */
export async function chooseSource(id: string = IDS.settlement) {
  await waitFor(() => expect(sourceField().querySelector(`option[value="${id}"]`)).not.toBeNull());
  fireEvent.change(sourceField(), { target: { value: id } });
}
