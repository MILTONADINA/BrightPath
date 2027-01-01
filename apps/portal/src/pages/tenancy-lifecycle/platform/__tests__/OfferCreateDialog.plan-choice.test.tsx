/** Feature 36 J135: a draft offer picks a published plan, never a typed code. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import OfferCreateDialog from '../OfferCreateDialog';
import { renderWithClient } from './render-helpers';

const mockGet = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: vi.fn() },
}));

describe('OfferCreateDialog plan choice', () => {
  beforeEach(() => mockGet.mockReset());

  it('offers the published plans and has no plan code box', async () => {
    mockGet.mockResolvedValue({
      data: { items: [{ name: 'Plus plan', value: 'plus' }], next_cursor: null, pagination: 'LIVE_KEYSET' },
    });
    renderWithClient(<OfferCreateDialog open onClose={vi.fn()} onDone={vi.fn()} />);
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /^Plan/ }));
    expect(screen.getByRole('option', { name: 'Plus plan (plus)' })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /Plan code/ })).not.toBeInTheDocument();
    expect(mockGet.mock.calls[0][1].params).toMatchObject({ kind: 'plan', limit: 100 });
  });
});
