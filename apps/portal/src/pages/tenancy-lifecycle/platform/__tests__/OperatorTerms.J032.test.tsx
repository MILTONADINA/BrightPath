import { webcrypto } from 'node:crypto';
import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import OperatorTerms from '../OperatorTerms';
import { approvedOffer, renderWithClient, TENANT_ID, TENANT_NAME } from './render-helpers';

const { get, post, confirm } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), confirm: vi.fn() }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string) => id === 'saas.trial.start',
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post } }));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp: confirm }) }));

afterEach(() => {
  vi.unstubAllGlobals();
});

it('picks tenant and approved terms, cancels without a probe, then submits only after elevation', async () => {
  vi.stubGlobal('crypto', webcrypto);
  const offer = approvedOffer();
  get.mockResolvedValueOnce({ data: [{ id: TENANT_ID, name: TENANT_NAME }] })
    .mockResolvedValueOnce({ data: { items: [offer], next_cursor: null } });
  confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  post.mockResolvedValue({ data: { ends_at: offer.valid_to } });
  renderWithClient(<OperatorTerms />);
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Tenant/ }));
  fireEvent.click(await screen.findByRole('option', { name: TENANT_NAME }));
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
  const [url, payload, options] = post.mock.calls[0];
  expect(url).toBe(`/platform/tenants/${TENANT_ID}/trials`);
  expect(payload).toMatchObject({ offer_id: offer.id, offer_version: offer.version });
  expect(payload.terms_digest).toMatch(/^[a-f0-9]{64}$/);
  expect(options.headers['Idempotency-Key']).toBe(payload.intent_id);
});
