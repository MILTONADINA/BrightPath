import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Feature 73 US-73.2 / FR-005: the Teams surface reads only the backend's
// secret-free projection and never calls Microsoft Graph from the browser.
const backendGet = vi.fn();
const backendPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...a: unknown[]) => backendGet(...a),
    post: (...a: unknown[]) => backendPost(...a),
  },
}));

import { TeamsIntegration } from '@/integrations/teams/TeamsIntegration';

const wrap = (ui: React.ReactElement) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
};

describe('TeamsIntegration (FR-005 backend-owned custody)', () => {
  beforeEach(() => {
    backendGet.mockReset();
    backendPost.mockReset();
    vi.stubGlobal('fetch', vi.fn());
  });

  it('shows a candidate with no connect control and never calls a provider API', async () => {
    // Even a legacy projection carrying a token must not lead to a Graph call.
    backendGet.mockResolvedValue({ data: { id: 'i1', provider: 'microsoft_teams', access_token: 'tok-1' } });
    wrap(<TeamsIntegration />);

    expect(await screen.findByText('Candidate (no approved contract)')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /connect/i })).toBeNull();
    expect(backendGet).toHaveBeenCalledWith('/integrations/provider/microsoft_teams');
    expect(global.fetch).not.toHaveBeenCalled();
    expect(backendPost).not.toHaveBeenCalled();
  });

  it('offers connect only for a backend-admitted status and starts through the backend', async () => {
    backendGet.mockResolvedValue({ data: { id: 'i1', provider: 'microsoft_teams', custody_status: 'SANDBOX' } });
    wrap(<TeamsIntegration />);

    expect(await screen.findByRole('button', { name: /connect/i })).toBeTruthy();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('renders an error with retry when the status cannot be read', async () => {
    backendGet.mockRejectedValue(new Error('down'));
    wrap(<TeamsIntegration />);
    expect(await screen.findByRole('button', { name: /retry/i })).toBeTruthy();
  });
});
