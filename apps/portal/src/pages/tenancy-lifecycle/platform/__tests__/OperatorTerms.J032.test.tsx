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
      return { data: { subscription: { id: SUBSCRIPTION, status: 'active' } } };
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
      return { data: { subscription: { id: SUBSCRIPTION, status: 'active' } } };
    return { data: { items: [], truncated: false } };
  });
  renderWithClient(<OperatorTerms />);
  await chooseTenant();
  expect(await screen.findByText('No suspension is in force for this tenant.')).toBeInTheDocument();
});

it('keeps one intent through a refused step-up and a lost answer, and changes it with the content', async () => {
  vi.stubGlobal('crypto', webcrypto);
  admitted.add('saas.suspend.apply');
  get.mockImplementation(async (path: string) =>
    path === '/platform/tenant-choices'
      ? tenants
      : { data: { subscription: { id: SUBSCRIPTION, status: 'active' } } },
  );
  confirm.mockResolvedValue(true);
  const refused = { response: { status: 403, data: { error: { code: 'LIFECYCLE.STEP_UP.REQUIRED' } } } };
  post.mockRejectedValueOnce(refused).mockRejectedValueOnce(new Error('lost')).mockRejectedValue(refused);
  renderWithClient(<OperatorTerms />);
  await chooseTenant();
  fireEvent.click(screen.getByRole('button', { name: 'Suspend entitlements' }));
  const dialog = within(await screen.findByRole('dialog'));
  await dialog.findByRole('option', { name: `${TENANT_NAME} · active` });
  fireEvent.change(dialog.getByRole('combobox', { name: /Subscription/ }), { target: { value: SUBSCRIPTION } });
  fireEvent.change(dialog.getByRole('textbox', { name: /Entitlement keys/ }), { target: { value: 'messaging' } });
  fireEvent.change(dialog.getByRole('textbox', { name: /map version/ }), { target: { value: '1' } });
  fireEvent.change(dialog.getByLabelText('Confirmation'), { target: { value: TENANT_NAME } });
  const reason = (value: string) =>
    fireEvent.change(dialog.getByRole('textbox', { name: /Reason/ }), { target: { value } });
  const submit = async (calls: number) => {
    const button = dialog.getByRole('button', { name: 'Suspend entitlements' });
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(calls));
  };
  reason('Dispute');
  await submit(1);
  await submit(2);
  reason('Other');
  await submit(3);
  reason('Dispute');
  await submit(4);
  const ids = post.mock.calls.map(([, body]) => body.intent_id);
  expect(ids[1]).toBe(ids[0]);
  expect(ids[2]).not.toBe(ids[0]);
  expect(ids[3]).toBe(ids[0]);
  expect(confirm).toHaveBeenCalledTimes(4);
});
