import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FieldsDialog } from './FieldsDialog';

it('keeps one intent id for one content, through a lost answer and an undone edit', async () => {
  const sent: string[] = [];
  const onSubmit = vi.fn((_values: object, intentId: string) => {
    sent.push(intentId);
    return Promise.reject(new Error('the answer was lost'));
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <FieldsDialog
        title="Draft"
        submitLabel="Save"
        fields={[{ name: 'reason', label: 'Reason' }]}
        invalidate={['x']}
        onClose={() => undefined}
        onSubmit={onSubmit}
      />
    </QueryClientProvider>
  );
  const send = async (text: string) => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
    const count = sent.length;
    const button = screen.getByRole('button', { name: 'Save' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(sent).toHaveLength(count + 1));
  };
  await send('first');
  await send('first');
  await send('second');
  await send('first');
  expect(sent[1]).toBe(sent[0]);
  expect(sent[2]).not.toBe(sent[0]);
  expect(sent[3]).toBe(sent[0]);
});
