/**
 * FR-009 (BP-BOARDING-WELFARE-001) — welfare events are read for one learner
 * through a bounded, restricted projection; the dormitory dashboard never
 * links to the welfare screen; a refused welfare write shows no internal code.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { WelfareEventForm } from '@/components/boarding/transitions/WelfareEventForm';
import { listWelfareEvents } from '@/lib/api/boarding/welfare-events';
import { apiError, page, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('BPA-BOARDING D4 FR-009', () => {
  it('BP-BOARDING-WELFARE-AC-001: the read names one learner and is bounded to 100 per page', async () => {
    api.get.mockResolvedValue(page([], 'cursor-2'));
    const result = await listWelfareEvents({ learnerId: 'learner-1', limit: 5000 });
    expect(api.get).toHaveBeenCalledWith('/boarding/welfare-events', {
      params: { learner_id: 'learner-1', limit: 100 },
    });
    expect(result.nextCursor).toBe('cursor-2');
  });

  it('BP-BOARDING-WELFARE-AC-001: the dormitory dashboard has no link to the welfare screen', () => {
    const dashboard = readFileSync(resolve(process.cwd(), 'src/pages/boarding/BoardingDashboard.tsx'), 'utf8');
    expect(dashboard).not.toMatch(/WelfarePage|boarding\/welfare|welfare-events/);
  });

  it('BP-BOARDING-WELFARE-AC-001: a refused welfare write shows the single denied state and no code', async () => {
    api.post.mockRejectedValue(apiError(403, 'FORBIDDEN'));
    const user = userEvent.setup();
    renderWithClient(<WelfareEventForm learnerId="learner-1" online />);
    await user.click(screen.getByRole('combobox', { name: /Support category/ }));
    await user.click(await screen.findByRole('option', { name: 'Welfare support' }));
    await user.type(screen.getByLabelText(/Support detail/), 'detail');
    await user.click(screen.getByRole('button', { name: 'Record support event' }));
    expect(await screen.findByTestId('attempt-denied')).toHaveTextContent("You can't open this, or it doesn't exist.");
    expect(screen.queryByText(/FORBIDDEN/)).not.toBeInTheDocument();
  });

  it('BP-BOARDING-WELFARE-AC-001: only the closed support categories are offered', async () => {
    const user = userEvent.setup();
    renderWithClient(<WelfareEventForm learnerId="learner-1" online />);
    await user.click(screen.getByRole('combobox', { name: /Support category/ }));
    const options = await screen.findAllByRole('option');
    expect(options.map((o) => o.textContent)).toEqual([
      'Welfare support',
      'Counselling support',
      'Health support',
    ]);
  });
});
