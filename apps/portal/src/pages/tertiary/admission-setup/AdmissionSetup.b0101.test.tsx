/**
 * b0101, G5.2 / INV-VERIFY-191: policy, offering and application screens. Real pages, transport stub
 * only. Every reference is picked from a server list; an unknown outcome keeps
 * the intent; another school's list is never shown.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const who = vi.hoisted(() => ({
  org: '00000000-0000-4000-8000-000000000002',
  admitted: [] as string[],
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted: new Set(who.admitted) }),
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => who.org }),
}));

import ApplicationPage from './ApplicationPage';
import OfferingsPage from './OfferingsPage';
import PoliciesPage from './PoliciesPage';

if (!File.prototype.arrayBuffer) {
  File.prototype.arrayBuffer = function read(this: File) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.readAsArrayBuffer(this);
    });
  };
}

const ORG = '00000000-0000-4000-8000-000000000002';
const OTHER = '00000000-0000-4000-8000-000000000009';
const page = (data: unknown[], next: string | null = null) => ({ data: { data, next_cursor: next } });

const draft = (id: string, version: number, publishable: boolean) => ({
  id,
  subject_key: 'fee',
  version,
  content: { authority: `bursary-${version}`, version_label: 'f' },
  created_at: '2027-01-01T00:00:00Z',
  publishable,
});

function lists(url: string, org: string) {
  const mine = org === ORG;
  if (url === '/tertiary/policy-drafts') return page([draft('d-new', 2, true), draft('d-old', 1, false)]);
  if (url === '/tertiary/offering-drafts') return page([]);
  if (url === '/tertiary/admission-programmes') {
    return page([{ id: 'prog-1', name: 'Nursing', code: 'NUR' }]);
  }
  if (url === '/tertiary/programme-offerings') {
    return page([{ id: 'off-1', title: mine ? 'Nursing 2027' : 'Other school intake' }]);
  }
  if (url === '/tertiary/applicants') return page([{ id: 'learner-1', name: 'Asha Test' }]);
  throw new Error(url);
}

function mount(node: () => React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = () => (
    <QueryClientProvider client={client}>
      <MemoryRouter>{node()}</MemoryRouter>
    </QueryClientProvider>
  );
  const view = render(tree());
  return () => view.rerender(tree());
}

const pick = async (label: string, option: string) => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: new RegExp(label) }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
};
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: new RegExp(label) }), { target: { value } });
const bodies = () => api.post.mock.calls.map((call) => call[1] as Record<string, unknown>);

beforeEach(() => {
  who.org = ORG;
  who.admitted = ['tertiary.application.review'];
  api.get.mockReset().mockImplementation((url: string, config: { params: { organization_id: string } }) =>
    Promise.resolve(lists(url, config.params.organization_id)),
  );
  api.post.mockReset().mockResolvedValue({ data: { id: 'new-1', version: 1 } });
});

describe('b0101 policies', () => {
  it('drafts one policy version with an intent and no typed reference', async () => {
    mount(() => <PoliciesPage />);
    await pick('Policy kind', 'Fees');
    type('Approving authority', 'bursary');
    type('Version label', 'f-v1');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0][0]).toBe('/tertiary/policy-drafts');
    expect(bodies()[0]).toMatchObject({
      organization_id: ORG,
      policy_kind: 'fee',
      body: { authority: 'bursary', version_label: 'f-v1' },
    });
    expect(api.post.mock.calls[0][2]).toEqual({
      headers: { 'Idempotency-Key': bodies()[0].intent_id },
    });
  });

  it('offers publication of the publishable draft only, with the version read', async () => {
    mount(() => <PoliciesPage />);
    const button = await screen.findByRole('button', { name: /Publish/ });
    expect(screen.getAllByRole('button', { name: /Publish/ })).toHaveLength(1);
    fireEvent.click(button);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0][0]).toBe('/tertiary/policy-drafts/d-new/publication');
    expect(bodies()[0]).toMatchObject({ organization_id: ORG, draft_version: 2 });
  });

  const twice = async (failure: unknown, said: string) => {
    api.post.mockRejectedValue(failure);
    mount(() => <PoliciesPage />);
    const button = await screen.findByRole('button', { name: /Publish/ });
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent(said);
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    return bodies().map((body) => body.intent_id);
  };

  it.each([
    ['a lost answer', new Error('Network Error')],
    ['a 500', { response: { status: 500, data: {} } }],
    ['a 408', { response: { status: 408, data: {} } }],
    [
      'an abandoned step-up',
      { response: { status: 403, data: { code: 'SECURITY.STEP_UP.REQUIRED' } } },
    ],
  ])('keeps the intent after %s', async (_name, failure) => {
    const [first, second] = await twice(failure, 'could not confirm');
    expect(second).toBe(first);
  });

  it('gives an undone edit its first intent back', async () => {
    api.post.mockRejectedValue(new Error('Network Error'));
    mount(() => <PoliciesPage />);
    await pick('Policy kind', 'Fees');
    type('Approving authority', 'bursary');
    const save = async (label: string, count: number) => {
      type('Version label', label);
      const button = screen.getByRole('button', { name: 'Save draft' });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
    };
    await save('one', 1);
    await save('two', 2);
    await save('one', 3);
    const ids = bodies().map((body) => body.intent_id);
    expect(ids[1]).not.toBe(ids[0]);
    expect(ids[2]).toBe(ids[0]);
  });

  it('ends the intent on a coded 4xx refusal', async () => {
    const refused = { response: { status: 409, data: { code: 'TERTIARY.STATE.CONFLICT' } } };
    const [first, second] = await twice(refused, 'changed since you opened it');
    expect(second).not.toBe(first);
  });
});

describe('b0101 admission number format', () => {
  it('sends a separator picked from the two the server takes', async () => {
    mount(() => <PoliciesPage />);
    await pick('Policy kind', 'Admission number format');
    type('Number prefix', 'NUR');
    await pick('Include the year', 'Yes');
    fireEvent.change(screen.getByRole('spinbutton', { name: /Digits/ }), { target: { value: '4' } });
    await pick('Separator', '/');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(bodies()[0].body).toEqual({
      namespace: 'NUR',
      include_year: true,
      sequence_pad: 4,
      separator: '/',
    });
  });
});

describe('b0101 offerings', () => {
  it('drafts an offering for a programme picked from the school list', async () => {
    mount(() => <OfferingsPage />);
    await pick('Programme', 'Nursing (NUR)');
    type('Title', 'Nursing 2027');
    await pick('Audience', 'Public');
    fireEvent.change(screen.getByLabelText(/Open from/), { target: { value: '2027-01-02T08:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0][0]).toBe('/tertiary/offering-drafts');
    expect(bodies()[0]).toMatchObject({
      organization_id: ORG,
      programme_ref: 'prog-1',
      title: 'Nursing 2027',
      audience: 'public',
      published_from: new Date('2027-01-02T08:00').toISOString(),
    });
  });
});

describe('b0101 application', () => {
  const fill = async () => {
    await pick('Programme offering', 'Nursing 2027');
    await pick('Applicant', 'Asha Test');
    await pick('Evidence type', 'Certificate');
    fireEvent.change(screen.getByLabelText(/Evidence file/), {
      target: { files: [new File(['abc'], 'cert.pdf')] },
    });
    await screen.findByText(/cert\.pdf/);
  };

  it('sends the picked references and the hash of the chosen file, then links the case', async () => {
    mount(() => <ApplicationPage />);
    await fill();
    fireEvent.click(screen.getByRole('button', { name: 'Record application' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post.mock.calls[0][0]).toBe('/tertiary/applications');
    const sha256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(bodies()[0]).toMatchObject({
      organization_id: ORG,
      offering_id: 'off-1',
      applicant_ref: 'learner-1',
      evidence: [{ evidence_id: `file-${sha256.slice(0, 32)}`, kind: 'certificate', sha256, fields: {} }],
    });
    const link = await screen.findByRole('link', { name: 'Open the application' });
    expect(link).toHaveAttribute('href', '/tertiary/admissions/new-1');
  });

  it('offers no case link to a person the case page does not admit', async () => {
    who.admitted = ['tertiary.application.submit'];
    mount(() => <ApplicationPage />);
    await fill();
    fireEvent.click(screen.getByRole('button', { name: 'Record application' }));
    expect(await screen.findByText(/Application recorded/)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Open the application' })).toBeNull();
  });

  it('keeps one intent through a lost answer', async () => {
    api.post.mockRejectedValue(new Error('Network Error'));
    mount(() => <ApplicationPage />);
    await fill();
    const button = screen.getByRole('button', { name: 'Record application' });
    fireEvent.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not confirm');
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(bodies()[1].intent_id).toBe(bodies()[0].intent_id);
  });

  it("never shows another school's list after the school changes", async () => {
    const rerender = mount(() => <ApplicationPage />);
    await pick('Programme offering', 'Nursing 2027');
    who.org = OTHER;
    rerender();
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: /Programme offering/ }));
    const list = await screen.findByRole('listbox');
    await within(list).findByRole('option', { name: 'Other school intake' });
    expect(within(list).queryByRole('option', { name: 'Nursing 2027' })).toBeNull();
  });
});
