/**
 * J181 / J182: the alumnus's own field visibility and purpose grants. Every
 * write names a choice from a list and the version the server returned; a
 * refused read is shown as refused, never as "nothing".
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, fireEvent, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { wrap } from '../preferences/preferences-test-fixtures';
import MyConsentPanel from './MyConsentPanel';

const profile = { grants: [{ purpose: 'RESEARCH', state: 'GRANTED', version: 3 }] };
const shown = {
  field: 'EMPLOYER', purpose: 'DIRECTORY', audience: 'STAFF',
  state: 'GRANTED', version: 4, window_end: '2027-01-31T23:59:59.000Z',
};

function serve(visibility: unknown[]) {
  api.get.mockImplementation((url: string) =>
    Promise.resolve({ data: url.endsWith('/visibility') ? { data: visibility } : profile }));
}

describe('J181/J182 My consent', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.put.mockReset();
    api.delete.mockReset();
    api.put.mockResolvedValue({ data: {} });
    api.delete.mockResolvedValue({ data: {} });
  });

  it('shows the refusal and no controls when the server refuses', async () => {
    api.get.mockRejectedValue({ response: { status: 404, data: { error: { code: 'NOT_FOUND' } } } });
    wrap(<MyConsentPanel />);
    expect(await screen.findByRole('alert')).toHaveTextContent('No matching record');
    expect(screen.queryByRole('button', { name: 'Show this detail' })).toBeNull();
  });

  it('says when nothing is shown', async () => {
    serve([]);
    wrap(<MyConsentPanel />);
    expect(await screen.findByText('None of your details are shown to anyone.')).toBeInTheDocument();
  });

  it('withdraws a field grant at the version read from the server', async () => {
    serve([shown]);
    wrap(<MyConsentPanel />);
    fireEvent.click(await screen.findByRole('button', { name: /Stop showing Employer/ }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith(
      '/alumni/me/visibility/EMPLOYER',
      expect.objectContaining({
        data: expect.objectContaining({ purpose: 'DIRECTORY', audience: 'STAFF', expected_version: 4 }),
      }),
    ));
  });

  it('withdraws a purpose grant at the version read from the server', async () => {
    serve([]);
    wrap(<MyConsentPanel />);
    fireEvent.click(await screen.findByRole('button', { name: 'Withdraw research' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith(
      '/alumni/me/grants/RESEARCH',
      expect.objectContaining({ data: expect.objectContaining({ expected_version: 3 }) }),
    ));
    expect(screen.queryByRole('button', { name: 'Allow directory' })).toBeNull();
  });
});
