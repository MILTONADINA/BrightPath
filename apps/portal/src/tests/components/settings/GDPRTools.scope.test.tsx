/**
 * F1167 — the admin GDPR tools must act on the TENANT, not on the caller.
 *
 * Both cards in this component are tenant-wide ("Export All Tenant Data",
 * "Request Tenant Data Erasure") and are mounted behind
 * `manage_system_settings`. They used to invoke the `gdpr-export-data` /
 * `gdpr-delete-data` edge functions, which are SELF-SERVICE ONLY: the export
 * collects the caller's own profile/roles/notifications/sessions, and the delete
 * records one gdpr_requests row for the caller and archives the caller's own
 * profile.
 *
 * The edge function grew a tenant-wide rejection branch, but it was UNREACHABLE:
 * an absent `scope` resolves to "self" and this component sent no scope. So an
 * admin clicking "Delete All Tenant Data" got a 200, the toast "Data deletion
 * request submitted successfully", their OWN account archived (a self-lockout,
 * the opposite of the intent), and no tenant request for anyone to process.
 *
 * These tests assert the intent is now carried by the route, not inferred:
 * tenant-wide controls hit the tenant-scoped backend routes and the
 * self-service edge functions are never called from here.
 *
 * Run: cd apps/portal && ./node_modules/.bin/vitest run \
 *        src/tests/components/settings/GDPRTools.scope.test.tsx
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// vi.mock factories are hoisted above these declarations, so the spies must be
// created inside vi.hoisted to exist by the time a factory runs.
const {
  invokeEdgeFunction,
  requestDataDeletion,
  exportTenantBackup,
  downloadBlob,
  toastSuccess,
  toastError,
} = vi.hoisted(() => ({
  invokeEdgeFunction: vi.fn(),
  requestDataDeletion: vi.fn(),
  exportTenantBackup: vi.fn(),
  downloadBlob: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'admin-1', tenant_id: 'tenant-1', full_name: 'Admin' },
    roles: [{ role: 'admin' }],
    hasRole: () => true,
    isLoading: false,
    user: { id: 'admin-1' },
    tenantId: 'tenant-1', getCurrentTenantId: () => 'tenant-1',
  }),
}));

// Any call through this module from THIS component is the defect: every edge
// function it could reach is caller-scoped.
vi.mock('@/lib/services/edgeFunctionService', () => ({ invokeEdgeFunction }));

vi.mock('@/lib/api/data-ops', () => ({ requestDataDeletion, exportTenantBackup }));

vi.mock('@/lib/utils/download', () => ({ downloadBlob }));

vi.mock('sonner', () => ({
  toast: { success: toastSuccess, error: toastError },
}));

import { GDPRTools } from '@/components/settings/GDPRTools';

const CONFIRM_PHRASE = 'REQUEST TENANT ERASURE';

function renderTools() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <GDPRTools />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/** Type the confirmation phrase, open the dialog, confirm. */
async function submitTenantDeletion(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByPlaceholderText(CONFIRM_PHRASE), CONFIRM_PHRASE);
  await user.click(screen.getByRole('button', { name: /request tenant erasure/i }));
  await user.click(
    screen.getByRole('button', { name: /record erasure request/i })
  );
}

describe('GDPRTools tenant-wide scope (F1167)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requestDataDeletion.mockResolvedValue({
      id: 'req-1',
      status: 'pending',
      requested_at: '2026-08-17T00:00:00.000Z',
    });
    exportTenantBackup.mockResolvedValue({ students: [] });
    invokeEdgeFunction.mockResolvedValue({ success: true });
  });

  // ---------------------------------------------------------------- REGRESSION
  it('REGRESSION: the tenant erasure control records a TENANT request and never calls the self-erasure edge function', async () => {
    const user = userEvent.setup();
    renderTools();

    await submitTenantDeletion(user);

    await waitFor(() => expect(requestDataDeletion).toHaveBeenCalledTimes(1));
    expect(requestDataDeletion).toHaveBeenCalledWith({
      reason: 'User requested full data deletion',
    });
    // The self-erasure path archives the caller's own profile; reaching it from
    // this admin control locked the operator out instead of erasing the tenant.
    expect(invokeEdgeFunction).not.toHaveBeenCalled();
  });

  it('REGRESSION: "Export All Tenant Data" reads the tenant backup route, not the caller-scoped export', async () => {
    const user = userEvent.setup();
    renderTools();

    await user.click(screen.getByRole('button', { name: /export all data/i }));

    await waitFor(() => expect(exportTenantBackup).toHaveBeenCalledTimes(1));
    expect(invokeEdgeFunction).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-003: success reports only the durable request and audit log', async () => {
    const user = userEvent.setup();
    renderTools();

    await submitTenantDeletion(user);

    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
    const message = String(toastSuccess.mock.calls[0][0]);
    expect(message).toBe(
      'Tenant erasure request recorded and audit-logged. No automatic data erasure is currently scheduled; contact support to arrange completion.'
    );
    expect(message).not.toMatch(/within 30 days|will be deleted/i);
    expect(toastError).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-003: warning says the request itself does not delete data', () => {
    renderTools();
    expect(screen.getByText(/the request itself does not delete data/i)).toBeVisible();
    expect(
      screen.getByText(/your own\s+account is not closed/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/you\s+will lose access to the system/i)
    ).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------- PRESERVATION
  it('PRESERVATION: the typed-confirmation gate still blocks an unconfirmed deletion', async () => {
    const user = userEvent.setup();
    renderTools();

    // Disabled, so the confirm dialog cannot be opened at all (the MUI button
    // carries pointer-events: none — user-event refuses to click it).
    expect(screen.getByRole('button', { name: /request tenant erasure/i })).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /record erasure request/i })
    ).not.toBeInTheDocument();

    // A near-miss phrase must not unlock it either.
    await user.type(screen.getByPlaceholderText(CONFIRM_PHRASE), 'request tenant erasure');
    expect(screen.getByRole('button', { name: /request tenant erasure/i })).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /record erasure request/i })
    ).not.toBeInTheDocument();
    expect(requestDataDeletion).not.toHaveBeenCalled();
    expect(invokeEdgeFunction).not.toHaveBeenCalled();
  });

  it('PRESERVATION: the authorized admin path still reaches the backend once the phrase is typed', async () => {
    const user = userEvent.setup();
    renderTools();

    await user.type(screen.getByPlaceholderText(CONFIRM_PHRASE), CONFIRM_PHRASE);
    expect(
      screen.getByRole('button', { name: /request tenant erasure/i })
    ).not.toBeDisabled();

    await user.click(screen.getByRole('button', { name: /request tenant erasure/i }));
    await user.click(
      screen.getByRole('button', { name: /record erasure request/i })
    );

    await waitFor(() => expect(requestDataDeletion).toHaveBeenCalledTimes(1));
    expect(toastError).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a rejected tenant deletion surfaces an error and never claims success', async () => {
    requestDataDeletion.mockRejectedValue(new Error('Forbidden'));
    const user = userEvent.setup();
    renderTools();

    await submitTenantDeletion(user);

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(String(toastError.mock.calls[0][0])).toMatch(/Forbidden/);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('PRESERVATION: a successful tenant export still downloads the JSON payload', async () => {
    const user = userEvent.setup();
    renderTools();

    await user.click(screen.getByRole('button', { name: /export all data/i }));

    await waitFor(() => expect(downloadBlob).toHaveBeenCalledTimes(1));
    const [blob, filename] = downloadBlob.mock.calls[0];
    expect(blob).toBeInstanceOf(Blob);
    expect(String(filename)).toMatch(/^data-export-\d{4}-\d{2}-\d{2}\.json$/);
    expect(toastSuccess).toHaveBeenCalledTimes(1);
  });

  it('PRESERVATION: a failed tenant export reports the error instead of an empty download', async () => {
    exportTenantBackup.mockRejectedValue(new Error('backup unavailable'));
    const user = userEvent.setup();
    renderTools();

    await user.click(screen.getByRole('button', { name: /export all data/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledTimes(1));
    expect(String(toastError.mock.calls[0][0])).toMatch(/backup unavailable/);
    expect(downloadBlob).not.toHaveBeenCalled();
  });
});
