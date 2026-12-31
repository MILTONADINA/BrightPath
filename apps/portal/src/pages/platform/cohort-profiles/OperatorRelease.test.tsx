import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { addBoundScreenNavItems } from '@/hooks/useRoleNavigation/nav-bound-screens';
import {
  NAV_OPERATION_BINDINGS,
  opensRoute,
} from '@/components/navigation/capability-projection/navOperationBindings';
import {
  renderWithClient,
  refusal,
} from '@/pages/tenancy-lifecycle/platform/__tests__/render-helpers';
import ReleaseControlPage from './ReleaseControlPage';

const { admitted, post, get, elevate } = vi.hoisted(() => ({
  admitted: new Set<string>(),
  post: vi.fn(),
  get: vi.fn(),
  elevate: vi.fn(),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (op: string) => admitted.has(op),
}));
vi.mock('@/components/web-session/useStepUp', () => ({
  useStepUp: () => ({ requestStepUp: elevate }),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get, post } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/components/shared/PageHeader', () => ({ PageHeader: () => <h1>Release control</h1> }));

beforeEach(() => {
  admitted.clear();
  vi.resetAllMocks();
  elevate.mockResolvedValue(true);
  post.mockResolvedValue({ data: {} });
});

it.each([
  ['release.manifest.read', 'release-control'],
  ['release.cohort.read', 'release-control'],
  ['release.manifest.draft', 'release-control'],
  ['release.manifest.admit', 'release-control'],
  ['saas.catalog.offer_list', 'commercial-offers'],
  ['saas.trial.start', 'operator-terms'],
  ['saas.suspend.apply', 'operator-terms'],
])('offers the menu only for projected %s', (id, path) => {
  const links: string[] = [];
  const menu = () =>
    addBoundScreenNavItems(
      (item) => links.push(item.href),
      (route) => opensRoute(route, NAV_OPERATION_BINDINGS[route], admitted)
    );
  menu();
  expect(links).toEqual([]);
  admitted.add(id);
  menu();
  expect(links).toContain(`/platform-admin/${path}`);
});

const choose = (name: string, text: string) =>
  fireEvent.change(screen.getByLabelText(name), {
    target: { files: [new File([text], 'input.json', { type: 'application/json' })] },
  });
const signatures = [{ key_id: 'test-1', algorithm: 'ed25519', signature: 'A'.repeat(86) + '==' }];
it.each(['draft', 'admit'])('preserves exact bytes and steps up before %s', async (action) => {
  admitted.add(`release.manifest.${action}`);
  renderWithClient(<ReleaseControlPage />);
  fireEvent.click(screen.getByText(action === 'draft' ? 'Draft manifest' : 'Admit manifest'));
  const manifest = '{  "sequence": 1 }\n';
  choose('Manifest file', manifest);
  if (action === 'admit') choose('Signatures file', JSON.stringify(signatures));
  const submit = await screen.findByRole('button', { name: 'Confirm and submit' });
  await waitFor(() => expect(submit).toBeEnabled());
  elevate.mockResolvedValueOnce(false);
  fireEvent.click(submit);
  expect(await screen.findByText(/not confirmed/i)).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(submit);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  expect(elevate).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE');
  const [path, body, config] = post.mock.calls[0];
  expect(path).toBe(action === 'draft' ? '/control/manifest-drafts' : '/control/manifests');
  expect(body).toEqual({
    manifest,
    intent_id: config.headers['Idempotency-Key'],
    ...(action === 'draft' ? {} : { signatures }),
  });
  expect(get).not.toHaveBeenCalled();
});

it('binds the selected manifest, observed state, target and exact challenge intent', async () => {
  admitted.add('release.manifest.read');
  admitted.add('release.manifest.transition');
  const digest = 'a'.repeat(64);
  get.mockResolvedValue({
    data: { items: [{ id: 'm1', state: 'ACTIVE', manifest_digest: digest, sequence: 1 }] },
  });
  renderWithClient(<ReleaseControlPage />);
  fireEvent.click(await screen.findByText('Suspend'));
  const challenge = await screen.findByText(new RegExp(`${digest}:ACTIVE->SUSPENDED:`));
  choose('Signatures file', JSON.stringify(signatures));
  const submit = screen.getByRole('button', { name: 'Confirm and submit' });
  await waitFor(() => expect(submit).toBeEnabled());
  fireEvent.click(submit);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
  const intent = challenge.textContent?.split(':').pop();
  expect(post).toHaveBeenCalledWith(
    '/control/manifests/m1/transitions',
    {
      expected_state: 'ACTIVE',
      target_state: 'SUSPENDED',
      signatures,
      intent_id: intent,
    },
    { headers: { 'Idempotency-Key': intent } }
  );
});

it('names a missing roster without echoing a response payload', async () => {
  admitted.add('release.cohort.read');
  get.mockRejectedValue(refusal('OPERATOR_ROSTER_UNVERIFIED', 403));
  renderWithClient(<ReleaseControlPage />);
  expect(await screen.findByText(/no verified operator roster/i)).toBeInTheDocument();
});
