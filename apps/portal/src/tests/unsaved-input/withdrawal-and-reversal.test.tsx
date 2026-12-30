import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WithdrawLearnerPanel } from '@/pages/enrolment-exit/WithdrawLearnerPanel';
import { ReversalRequestForm } from '@/pages/finance/collection/ReversalRequestForm';
import { leaveEditor, mountGuarded, unloadPrevented } from './guard-test-helper';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));

beforeEach(() => {
  api.get.mockReset().mockRejectedValue({ response: { status: 404, data: { error: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' } } } });
});
const families = [
  { name: 'learner withdrawal', field: /Reason details \(optional\)/,
    element: <WithdrawLearnerPanel enrolmentId="enrolment-1" schoolTimeZone="Africa/Nairobi" /> },
  { name: 'reversal request', field: /^Reason/,
    element: (
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <ReversalRequestForm initialSettlementId="" onRequested={vi.fn()} />
      </QueryClientProvider>
    ) },
];
for (const { name, field, element } of families) {
  describe(name, () => {
    it('does not warn for a clean form', async () => {
      mountGuarded(element);
      await screen.findByLabelText(field);
      expect(unloadPrevented()).toBe(false);
      leaveEditor();
      expect(screen.getByText('Destination')).toBeInTheDocument();
    });
    it('warns for authored input, keeps it on Stay, and releases on undo', async () => {
      mountGuarded(element);
      const input = await screen.findByLabelText(field);
      fireEvent.change(input, { target: { value: 'Authored reason' } });
      expect(unloadPrevented()).toBe(true);
      leaveEditor();
      fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
      expect(input).toHaveValue('Authored reason');
      fireEvent.change(input, { target: { value: '' } });
      expect(unloadPrevented()).toBe(false);
    });
  });
}
