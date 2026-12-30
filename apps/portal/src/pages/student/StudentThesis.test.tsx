import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import StudentThesis from './StudentThesis';

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: () => null }));

describe('FR-011-AC-OWN-PROJECTS student thesis submission', () => {
  it('FR-011 submits the fingerprint of the chosen file for an own project', async () => {
    get.mockResolvedValue({ data: { items: [{ id: 'p1', title: 'My thesis', status: null }], next_cursor: null } });
    post.mockResolvedValue({ data: { version: 1, receipt_id: 'r-1' } });
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <StudentThesis />
      </QueryClientProvider>,
    );
    fireEvent.mouseDown(await screen.findByRole('combobox'));
    fireEvent.click(screen.getByRole('option', { name: 'My thesis' }));
    const file = new File(['abc'], 'thesis.pdf');
    Object.defineProperty(file, 'arrayBuffer', { value: async () => new TextEncoder().encode('abc').buffer });
    fireEvent.change(screen.getByLabelText('Thesis file'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit thesis version' }));
    await screen.findByText(/Version 1 recorded/);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe('/university/research/p1/submissions');
    expect(post.mock.calls[0][1].content_digest).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
