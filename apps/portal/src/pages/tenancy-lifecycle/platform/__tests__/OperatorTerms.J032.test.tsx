import { webcrypto } from 'node:crypto';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import OperatorTerms from '../OperatorTerms';
import { approvedOffer, renderWithClient, TENANT_ID, TENANT_NAME } from './render-helpers';

const { get, post, confirm, admitted } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  confirm: vi.fn(),
  admitted: new Set<string>(),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string) => admitted.has(id),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post } }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp: confirm }) }));

beforeEach(() => {
  admitted.clear();
  get.mockReset();
  post.mockReset();
  confirm.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const SUBSCRIPTION = '66666666-6666-4666-8666-666666666666';
const tenants = { data: { items: [{ id: TENANT_ID, name: TENANT_NAME, domain: null }], next_cursor: null } };
const chooseTenant = async () => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Tenant/ }));
  fireEvent.click(await screen.findByRole('option', { name: TENANT_NAME }));
};

it('picks tenant and approved terms, cancels without a probe, then submits only after elevation', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const offer = approvedOffer();
  admitted.add('saas.trial.start');
  get.mockResolvedValueOnce(tenants).mockResolvedValueOnce({ data: { items: [offer], truncated: false } });
  confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  post.mockResolvedValue({ data: { ends_at: offer.valid_to } });
  renderWithClient(<OperatorTerms />);
  await chooseTenant();
  expect(screen.queryByText('Suspend entitlements')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Start trial' }));
  const dialog = within(await screen.findByRole('dialog'));
  fireEvent.mouseDown(await dialog.findByRole('combobox', { name: /Approved offer/ }));
  fireEvent.click(await screen.findByRole('option', { name: /first-school v2/ }));
  fireEvent.change(dialog.getByLabelText('Confirmation'), { target: { value: 'first-school v2' } });
  const submit = dialog.getByRole('button', { name: 'Start trial' });
  fireEvent.click(submit);
  expect(await dialog.findByText(/Identity not confirmed/)).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(submit);
  expect(await screen.findByText(/Trial recorded/)).toBeInTheDocument();
  expect(confirm).toHaveBeenLastCalledWith('PLATFORM_TENANT_LIFECYCLE');
  expect(confirm.mock.invocationCallOrder[1]).toBeLessThan(post.mock.invocationCallOrder[0]);
  expect(post).toHaveBeenCalledTimes(1);
  // A trial-only operator reads the trial choices, never the operator catalogue.
  expect(get.mock.calls.map(([path]) => path)).toEqual([
    '/platform/tenant-choices',
    `/platform/tenants/${TENANT_ID}/trial-offers`,
  ]);
  const [url, payload, options] = post.mock.calls[0];
  expect(url).toBe(`/platform/tenants/${TENANT_ID}/trials`);
  expect(payload).toMatchObject({ offer_id: offer.id, offer_version: offer.version });
  expect(payload.terms_digest).toMatch(/^[a-f0-9]{64}$/);
  expect(options.headers['Idempotency-Key']).toBe(payload.intent_id);
});

const suspensionItem = (id: string, liftAllowed: boolean, reason: string) => ({
  id,
  entitlement_keys: ['messaging'],
  effective_at: '2026-11-13T12:00:00.000Z',
  reason,
  lift_allowed: liftAllowed,
});

it('lists every suspension in force and lifts the chosen one, without a typed id', async () => {
  vi.stubGlobal('crypto', webcrypto);
  admitted.add('saas.suspend.lift');
  const other = '77777777-7777-4777-8777-777777777777';
  const mine = '88888888-8888-4888-8888-888888888888';
  let items = [suspensionItem(mine, false, 'Mine'), suspensionItem(other, true, 'Dispute')];
  get.mockImplementation(async (path: string) => {
    if (path === '/platform/tenant-choices') return tenants;
    if (path.endsWith('/subscription'))
      return { data: { id: SUBSCRIPTION, tenant_id: TENANT_ID, status: 'active' } };
    return { data: { items, truncated: false } };
  });
  confirm.mockResolvedValue(true);
  post.mockImplementation(async () => {
    items = [items[0]];
    return { data: { id: other, state: 'lifted', subscription_id: SUBSCRIPTION } };
  });
  renderWithClient(<OperatorTerms />);
  await chooseTenant();
  expect(await screen.findByText(/A second operator must lift this one/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Lift suspension: Mine' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Lift suspension: Dispute' }));
  const dialog = within(await screen.findByRole('dialog'));
  await dialog.findByRole('option', { name: `${TENANT_NAME} · active` });
  fireEvent.change(dialog.getByRole('combobox', { name: /Subscription/ }), { target: { value: SUBSCRIPTION } });
  fireEvent.change(dialog.getByRole('textbox', { name: /Reason/ }), { target: { value: 'Resolved' } });
  fireEvent.change(dialog.getByLabelText('Confirmation'), { target: { value: TENANT_NAME } });
  fireEvent.click(dialog.getByRole('button', { name: 'Lift suspension' }));
  expect(await screen.findByText(/Suspension status: lifted/)).toBeInTheDocument();
  expect(post.mock.calls[0][0]).toBe(
    `/platform/tenants/${TENANT_ID}/subscriptions/${SUBSCRIPTION}/suspensions/${other}/lift`,
  );
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Lift suspension: Dispute' })).toBeNull());
});

it('says so when nothing is suspended', async () => {
  admitted.add('saas.suspend.lift');
  get.mockImplementation(async (path: string) => {
    if (path === '/platform/tenant-choices') return tenants;
    if (path.endsWith('/subscription'))
      return { data: { id: SUBSCRIPTION, tenant_id: TENANT_ID, status: 'active' } };
    return { data: { items: [], truncated: false } };
  });
  renderWithClient(<OperatorTerms />);
  await chooseTenant();
  expect(await screen.findByText('No suspension is in force for this tenant.')).toBeInTheDocument();
});
it.each(['Revoke', 'Reissue'])('binds %s to the selected administrator invitation', async (action) => {
  vi.stubGlobal('crypto', webcrypto);
  admitted.add('identity.platform_administrator.invitation_list');
  const page = { data: { items: [{ id: SUBSCRIPTION, state: 'pending', version: 4,
    created_at: new Date(0).toISOString(), masked_email: '***@***' }], next_cursor: null } };
  get.mockResolvedValueOnce(tenants).mockResolvedValue(page);
  post.mockResolvedValue({ data: { state: 'revoked' } });
  confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  renderWithClient(<OperatorTerms />);
  await chooseTenant();
  const button = await screen.findByRole('button', { name: action });
  fireEvent.click(button);
  await screen.findByText(/Nothing was submitted/);
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  const [path, body, config] = post.mock.calls[0];
  expect(path).toBe(`/platform/tenants/${TENANT_ID}/administrator-invitations/${SUBSCRIPTION}/${action.toLowerCase()}`);
  expect(body).toEqual({ intent_id: expect.any(String), expected_version: 4 });
  expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  expect(confirm.mock.calls[0]).toEqual(confirm.mock.calls[1]);
  expect(confirm).toHaveBeenCalledWith('PLATFORM_ROLE_GRANT', expect.objectContaining({ evidenceDigest: expect.stringMatching(/^sha256:/) }));
});

it('reads one page of tenants at a time, searches on the server and keeps the choice', async () => {
  admitted.add('saas.trial.start');
  const later = { id: '99999999-9999-4999-8999-999999999999', name: 'Later School', domain: null };
  get.mockImplementation(async (_path: string, { params }: { params: { after?: string; search?: string } }) => {
    if (params.after || params.search) return { data: { items: [later], next_cursor: null } };
    return { data: { ...tenants.data, next_cursor: TENANT_ID } };
  });
  renderWithClient(<OperatorTerms />);
  await chooseTenant();
  expect(get).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'More tenants' }));
  await screen.findByRole('button', { name: 'First tenants' });
  await waitFor(() => expect(screen.queryByRole('button', { name: 'More tenants' })).toBeNull());
  expect(get.mock.calls[1][1].params).toEqual({ limit: 100, after: TENANT_ID });
  expect(screen.getByRole('combobox', { name: /Tenant/ })).toHaveValue(TENANT_NAME);
  fireEvent.change(screen.getByLabelText('Search by name'), { target: { value: ' later ' } });
  fireEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(get).toHaveBeenCalledTimes(3));
  expect(get.mock.calls[2][1].params).toEqual({ limit: 100, search: 'later' });
});
