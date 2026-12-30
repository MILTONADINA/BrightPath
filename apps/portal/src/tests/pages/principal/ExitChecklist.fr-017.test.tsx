import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => 'org-a' }) }));

import { ExitChecklistView } from '@/pages/principal/ExitChecklist';
import { EXIT_ITEM_LABEL, EXIT_STATE_TEXT } from '@/pages/principal/exit-checklist-labels';
import type { ExitChecklist } from '@/pages/principal/accessCapabilities';

const at = '2026-11-12T08:00:00.000Z';
const exit: ExitChecklist = {
  id: 'f1', organization_id: 'org-a', principal_id: 'p1', effective_at: at, status: 'SCHEDULED',
  items: [
    { kind: 'GRANTS', state: 'FAILED', detail: 'RETRY', updated_at: at },
    { kind: 'SESSIONS', state: 'PENDING', detail: 'WAITING_FOR_GRANTS', updated_at: at },
    { kind: 'ASSETS', state: 'OPEN_ELSEWHERE', detail: null, updated_at: at },
    { kind: 'HANDOVER', state: 'OPEN_ELSEWHERE', detail: null, updated_at: at },
    { kind: 'RETENTION', state: 'OPEN_ELSEWHERE', detail: null, updated_at: at },
    { kind: 'PAYROLL_RECOVERY', state: 'PRESERVED', detail: null, updated_at: at },
  ],
};

/** FR-017: every exit work item is shown separately with its own text status, never colour alone. */
describe('ExitChecklist FR-017', () => {
  it('shows each of the six work items separately with its own status text', () => {
    render(<ExitChecklistView exit={exit} />);
    const list = screen.getByRole('list', { name: 'Exit work items' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(6);
    for (const item of exit.items) {
      const row = screen.getByTestId(`exit-item-${item.kind}`);
      expect(row).toHaveTextContent(EXIT_ITEM_LABEL[item.kind]);
      expect(row).toHaveTextContent(EXIT_STATE_TEXT[item.state]);
    }
  });

  it('an interrupted grants item shows as failed and retried, while the others keep their own states', () => {
    render(<ExitChecklistView exit={exit} />);
    expect(screen.getByTestId('exit-item-GRANTS')).toHaveTextContent(/Failed - will be retried/);
    expect(screen.getByTestId('exit-item-SESSIONS')).toHaveTextContent(/Waiting/);
  });

  it('payslip access and payroll recovery are shown as kept', () => {
    render(<ExitChecklistView exit={exit} />);
    expect(screen.getByTestId('exit-item-PAYROLL_RECOVERY')).toHaveTextContent(/Payslip access and payroll recovery/);
    expect(screen.getByTestId('exit-item-PAYROLL_RECOVERY')).toHaveTextContent(/Kept - authorized access stays/);
  });

  it('says history is kept and that the fence needs attention when its creator lost authority', () => {
    render(<ExitChecklistView exit={{ ...exit, status: 'ATTENTION' }} />);
    expect(screen.getByText(/history are kept/)).toBeInTheDocument();
    expect(screen.getByText(/Needs attention/)).toBeInTheDocument();
  });
});
