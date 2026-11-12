import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

import { GrantNotificationStateView } from '@/pages/principal/GrantNotificationState';

describe('GrantNotificationState (FR-012)', () => {
  it('shows an active grant beside a failed delivery as two separate facts', () => {
    render(
      <GrantNotificationStateView
        data={{
          grant_status: 'ACTIVE',
          deliveries: [{ id: 'd1', channel: 'email', state: 'FAILED', failure_code: 'PROVIDER_TIMEOUT', attempted_at: null }],
        }}
      />,
    );
    expect(screen.getByText('Grant active')).toBeInTheDocument();
    expect(screen.getByText(/Delivery failed/)).toBeInTheDocument();
    expect(screen.getByText(/The grant is still active/)).toBeInTheDocument();
  });

  it('never presents a sent notification as acceptance', () => {
    render(
      <GrantNotificationStateView
        data={{ grant_status: 'ACTIVE', deliveries: [{ id: 'd1', channel: 'email', state: 'SENT', failure_code: null, attempted_at: null }] }}
      />,
    );
    expect(screen.getByText(/not proof the person accepted/)).toBeInTheDocument();
    expect(screen.queryByText(/^Accepted/)).not.toBeInTheDocument();
  });
});
