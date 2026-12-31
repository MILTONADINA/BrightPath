import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { AxiosAdapter, AxiosResponse } from 'axios';
import { AxiosError } from 'axios';
import { backendApi } from '@/lib/api/backendApi';
import { FirstRunDashboard } from '@/components/dashboard/first-run/FirstRunDashboard';
import {
  firstRunPort, type ApprovalRequirement, type FirstRunPort, type FirstRunScope,
} from '@/components/dashboard/first-run/first-run-port';

vi.mock('@/lib/api/backendApi', async () => {
  const { createAuthenticatedApiClient: create } = await import('@brightpath/shared/api');
  return { backendApi: create({ baseURL: '/api/v1', timeout: 1000,
    cookieSession: { getCsrfToken: async () => null, refreshSession: async () => false },
    expectJsonResponses: true }) };
});

const scope: FirstRunScope = { tenantId: 'tenant-a', schoolId: 'school-a', personId: 'person-a' };
const empty = { totalStudents: 0, totalStaff: 0, totalClasses: 0, pendingInvites: 0 };
const pending = <T,>() => new Promise<T>(() => {});

function fakePort(approval: ApprovalRequirement = { status: 'not-required' }): FirstRunPort {
  return { readStats: vi.fn(async () => empty), readProgress: vi.fn(async () => []),
    readApproval: vi.fn(async () => approval) };
}
function element(port: FirstRunPort, at: FirstRunScope = scope) {
  return <MemoryRouter><FirstRunDashboard scope={at} port={port} canOpen={() => true} /></MemoryRouter>;
}
function card(title: string) {
  const heading = screen.getByRole('heading', { name: title });
  const holder = heading.closest('li') ?? heading.parentElement;
  if (!holder) throw new Error('card not found');
  return within(holder);
}

/** Answer every request the shared client makes with one server error envelope. */
function refuseEverything(status: number, code: string) {
  const adapter: AxiosAdapter = async (config) => {
    const response: AxiosResponse = { status, statusText: 'refused', config,
      headers: { 'content-type': 'application/json' },
      data: { success: false, error: { code, message: 'refused' } } };
    throw new AxiosError('refused', 'ERR_BAD_REQUEST', config, undefined, response);
  };
  backendApi.defaults.adapter = adapter;
}

describe('first-school acceptance criteria', () => {
  it('names the empty cause for staff and pending invitations instead of showing zero', async () => {
    render(element(fakePort()));
    expect(await screen.findByText('No staff records yet.')).toBeInTheDocument();
    expect(screen.getByText('No pending invitations.')).toBeInTheDocument();
    expect(screen.queryByText(/Recorded: 0/)).not.toBeInTheDocument();
  });

  it('gives every card and checklist step its own next destination', async () => {
    render(element(fakePort()));
    await screen.findByText('No learners recorded yet.');
    const expected: Array<[string, string]> = [
      ['Learners', '/students/onboard'], ['Staff', '/identity/invitations'],
      ['Active classes', '/admin/academic-structure'], ['Pending invitations', '/identity/invitations'],
      ['School details', '/admin/school-settings'], ['Academic structure', '/admin/academic-structure'],
      ['First staff invitation', '/identity/invitations'], ['First learners', '/students/onboard'],
    ];
    for (const [title, href] of expected) {
      expect(card(title).getByRole('link')).toHaveAttribute('href', href);
    }
  });

  for (const code of ['RELEASE.OPERATION.DISABLED', 'RELEASE_AUTHORITY_UNAVAILABLE', 'RELEASE.AUTHORITY.UNAVAILABLE']) {
    it(`says not available yet when the server answers ${code}`, async () => {
      refuseEverything(code === 'RELEASE.OPERATION.DISABLED' ? 404 : 503, code);
      render(element(firstRunPort));
      expect(await screen.findByText(/school records: not available yet/)).toBeInTheDocument();
      expect(screen.getByText(/setup progress: not available yet/)).toBeInTheDocument();
      expect(screen.queryByText(/Could not verify/)).not.toBeInTheDocument();
      expect(screen.queryByText(/your current access does not include/)).not.toBeInTheDocument();
    });
  }

  for (const code of ['OPERATION.NOT_PERMITTED', 'ACCESS.AUTHORITY.DENIED', 'AUTHORIZATION_DENIED', 'FORBIDDEN']) {
    it(`reads a 403 ${code} as an access refusal of an operation that exists`, async () => {
      refuseEverything(403, code);
      render(element(firstRunPort));
      expect(await screen.findByText(/school records: your current access does not include this/)).toBeInTheDocument();
      expect(screen.getByText(/setup progress: your current access does not include this/)).toBeInTheDocument();
      expect(screen.queryByText(/school records: not available yet/)).not.toBeInTheDocument();
      expect(screen.queryByText(/Could not verify school records/)).not.toBeInTheDocument();
      expect(screen.queryByText('No learners recorded yet.')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Retry school records' })).toBeInTheDocument();
    });
  }

  it('shows a server failure as a load failure, never as empty or unavailable', async () => {
    refuseEverything(503, 'DATABASE_UNAVAILABLE');
    render(element(firstRunPort));
    expect(await screen.findByText(/Could not verify school records/)).toBeInTheDocument();
    expect(screen.queryByText(/school records: not available yet/)).not.toBeInTheDocument();
    expect(screen.queryByText('No learners recorded yet.')).not.toBeInTheDocument();
  });

  it('refreshes school records and saved progress from the server on request', async () => {
    const port = fakePort();
    render(element(port));
    await screen.findByText('No learners recorded yet.');
    await userEvent.click(await screen.findByRole('button', { name: 'Refresh school records' }));
    await waitFor(() => expect(port.readStats).toHaveBeenCalledTimes(2));
    expect(port.readProgress).toHaveBeenCalledTimes(1);
    await userEvent.click(await screen.findByRole('button', { name: 'Refresh setup progress' }));
    await waitFor(() => expect(port.readProgress).toHaveBeenCalledTimes(2));
    expect(port.readStats).toHaveBeenCalledTimes(2);
  });

  it('labels every step unverified while saved progress has not been read', () => {
    const port = fakePort();
    port.readProgress = () => pending();
    render(element(port));
    expect(screen.getAllByText('Saved progress is not verified.')).toHaveLength(4);
    expect(screen.queryByText('No completion recorded yet.')).not.toBeInTheDocument();
  });

  it('says when a step needs no approval and shows no invite prompt', async () => {
    render(element(fakePort({ status: 'not-required' })));
    expect(await screen.findByText('No approval is required for this setup step.')).toBeInTheDocument();
    expect(screen.queryByText(/Invite another person and name an approver/)).not.toBeInTheDocument();
  });

  it('shows the retry as a fresh load, not the previous failure', async () => {
    const port = fakePort();
    port.readStats = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementation(() => pending());
    render(element(port));
    await userEvent.click(await screen.findByRole('button', { name: 'Retry school records' }));
    expect(screen.getByText('Loading school records…')).toBeInTheDocument();
    expect(screen.queryByText(/Could not verify school records/)).not.toBeInTheDocument();
  });

  it('aborts the outstanding reads when the view goes away', async () => {
    const signals: AbortSignal[] = [];
    const port = fakePort();
    port.readStats = (_scope, signal) => { signals.push(signal); return pending(); };
    const view = render(element(port));
    await waitFor(() => expect(signals).toHaveLength(1));
    expect(signals[0].aborted).toBe(false);
    view.unmount();
    expect(signals[0].aborted).toBe(true);
  });

  for (const changed of ['tenantId', 'schoolId', 'personId'] as const) {
    it(`hides the previous figures the moment only the ${changed} changes`, async () => {
      const port = fakePort();
      port.readStats = vi.fn().mockResolvedValueOnce({ ...empty, totalStudents: 42 })
        .mockImplementation(() => pending());
      const view = render(element(port));
      expect(await screen.findByText('Recorded: 42')).toBeInTheDocument();
      view.rerender(element(port, { ...scope, [changed]: 'other' }));
      expect(screen.queryByText('Recorded: 42')).not.toBeInTheDocument();
      expect(screen.getByText('Loading school records…')).toBeInTheDocument();
      await act(async () => { await Promise.resolve(); });
      expect(port.readStats).toHaveBeenLastCalledWith({ ...scope, [changed]: 'other' }, expect.any(AbortSignal));
    });
  }

  it('only ever reads: no write and no caller-chosen school leaves the browser', async () => {
    const seen: Array<{ method: string | undefined; url: string | undefined; params: unknown; body: unknown }> = [];
    backendApi.defaults.adapter = async (config) => {
      seen.push({ method: config.method, url: config.url, params: config.params, body: config.data });
      const data = config.url === '/onboarding/state'
        ? { data: [], meta: { hasMore: false } } : empty;
      return { data: { success: true, data }, status: 200, statusText: 'OK',
        headers: { 'content-type': 'application/json' }, config };
    };
    render(element(firstRunPort));
    await userEvent.click(await screen.findByRole('button', { name: 'Refresh school records' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Refresh setup progress' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Retry approver requirements' }));
    await waitFor(() => expect(seen).toHaveLength(4));
    for (const request of seen) {
      expect(request.method).toBe('get');
      expect(request.body).toBeUndefined();
      expect(JSON.stringify([request.url, request.params])).not.toMatch(/tenant|school|person/i);
    }
  });
});
