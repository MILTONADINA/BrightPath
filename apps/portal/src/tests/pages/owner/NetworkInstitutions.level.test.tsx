/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001: the (unrouted) owner institutions dialog
 * passes the chosen institution level to createSchool, which sends it as
 * CreateSchoolDto.level on POST /owner/organizations/:id/schools.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockCreateSchool } = vi.hoisted(() => ({ mockCreateSchool: vi.fn() }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/lib/api/owner', () => ({
  fetchOwnerInstitutions: vi.fn().mockResolvedValue([]),
  fetchOwnerOrganization: vi.fn().mockResolvedValue({ id: 'org-1' }),
  createSchool: (...args: unknown[]) => mockCreateSchool(...args),
}));

import NetworkInstitutions from '@/pages/owner/NetworkInstitutions';

describe('NetworkInstitutions create', () => {
  it('BP-INSTITUTION-MODEL-SEMANTICS-001 passes the selected level to the school create request', async () => {
    mockCreateSchool.mockResolvedValue({ id: 's1' });
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={qc}><MemoryRouter><NetworkInstitutions /></MemoryRouter></QueryClientProvider>);

    fireEvent.click(screen.getByText('Add Institution'));
    fireEvent.change(await screen.findByLabelText(/Institution Name/), { target: { value: 'Hill Campus' } });
    const create = screen.getByRole('button', { name: 'Create Institution' });
    expect(create).toBeDisabled();
    fireEvent.mouseDown(screen.getByLabelText(/Institution level/));
    fireEvent.click(await screen.findByRole('option', { name: 'Postgraduate Institution' }));
    await waitFor(() => expect(create).not.toBeDisabled());
    fireEvent.click(create);

    await waitFor(() => expect(mockCreateSchool).toHaveBeenCalledTimes(1));
    expect(mockCreateSchool.mock.calls[0][0]).toBe('org-1');
    expect(mockCreateSchool.mock.calls[0][1]).toMatchObject({ name: 'Hill Campus', level: 'postgraduate' });
  });
});
