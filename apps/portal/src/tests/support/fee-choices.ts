/** b0101: the doubles a test of a fee-drafting form needs for its pick lists. */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

/** One complete page per list, naming the ids a test expects to be sent. */
export function choicePages(rows: Record<string, [id: string, name: string][]>) {
  return async (list: string) => ({
    data: (rows[list] ?? []).map(([id, name]) => ({ id, name })),
    next_cursor: null,
  });
}

/** Opens an MUI select and takes one option once its list has answered. */
export async function pick(field: RegExp, option: string) {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
  await userEvent.keyboard('{Escape}');
}
