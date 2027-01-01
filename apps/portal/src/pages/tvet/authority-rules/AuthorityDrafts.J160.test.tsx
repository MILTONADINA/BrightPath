/**
 * J160-AUTHORITY-DATA (INV-AUTHZ-600): the routed screen drafts a regulator
 * authority version and an accreditor vocabulary, a second person publishes,
 * and every version reads "recorded by the school". Only the transport, the
 * signed-in school and the capability answer are replaced.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const get = vi.fn();
const post = vi.fn();
const admitted = new Set<string>();

vi.mock('@/lib/api/backend-api-client', () => ({
  backendApi: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
  },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG }),
}));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', admitted }),
}));

import AuthorityRulesPage from './AuthorityRulesPage';

const ORG = '22222222-2222-4222-8222-222222222222';
const DIGEST = 'd'.repeat(64);

const pending = {
  id: '77777777-7777-4777-8777-777777777777',
  subject_id: '88888888-8888-4888-8888-888888888888',
  subject_name: 'Training authority',
  base_version_no: 0,
  source_document_ref: 'Gazette notice 12',
  source_document_date: '2025-11-30',
  content: { jurisdiction_country: 'KE', effective_from: '2026-01-01' },
  draft_digest: DIGEST,
  created_at: '2026-12-31T00:00:00.000Z',
  authored_by_caller: false,
  current: true,
};

let drafts: unknown[] = [];
let versions: unknown[] = [];

beforeEach(() => {
  get.mockReset();
  post.mockReset();
  admitted.clear();
  drafts = [];
  versions = [];
  get.mockImplementation((path: string) =>
    Promise.resolve({
      data: {
        items:
          path === '/tvet/regulator-authority-drafts'
            ? drafts
            : path === '/tvet/regulator-authority-versions'
              ? versions
              : [],
        next_cursor: null,
      },
    })
  );
});

function open() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/tvet/authority-rules']}>
        <AuthorityRulesPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

const refusal = (status: number, code: string) =>
  Object.assign(new Error(code), {
    isAxiosError: true,
    response: { status, data: { error: { code, message: code } }, headers: {} },
  });

async function fillRegulator(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText(/Regulator name/), 'Training authority');
  await user.type(screen.getByLabelText(/Country code/), 'ke');
  await user.type(screen.getByLabelText(/In force from/), '2026-01-01');
  await user.type(screen.getAllByLabelText(/Document reference/)[0], 'Gazette notice 12');
  await user.type(screen.getAllByLabelText(/Document date/)[0], '2025-11-30');
}

describe('J160-AUTHORITY-DATA authority drafts on the authority rules screen', () => {
  it('shows no drafting form to a person without the capability', async () => {
    open();
    expect(await screen.findByRole('heading', { name: 'Regulator authority' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save regulator draft/ })).not.toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith('/tvet/regulator-authority-drafts', expect.anything());
  });

  it('drafts with a generated subject id, and retries the same intent after a lost answer', async () => {
    admitted.add('tvet.regulator_authority.version');
    admitted.add('tvet.regulator_authority.read');
    post.mockRejectedValueOnce(refusal(503, 'SERVICE_UNAVAILABLE')).mockResolvedValue({
      data: pending,
    });
    const user = userEvent.setup();
    open();
    await fillRegulator(user);
    const save = screen.getByRole('button', { name: 'Save regulator draft' });
    await user.click(save);
    expect(await screen.findByText(/Not saved/)).toBeInTheDocument();
    await user.click(save);
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [first, second] = post.mock.calls;
    expect(second).toEqual(first);
    expect(first[2]).toEqual({
      headers: { 'Idempotency-Key': (first[1] as { intent_id: string }).intent_id },
    });
    expect(first[0]).toMatch(/^\/tvet\/regulators\/[0-9a-f-]{36}\/authority-drafts$/);
    expect(first[1]).toMatchObject({
      organization_id: ORG,
      base_version_no: 0,
      regulator_name: 'Training authority',
      jurisdiction_country: 'KE',
      effective_from: '2026-01-01',
      source_document_ref: 'Gazette notice 12',
      source_document_date: '2025-11-30',
    });
  });

  it('publishes another person\u2019s draft with the digest that was read', async () => {
    admitted.add('tvet.regulator_authority.version');
    admitted.add('tvet.regulator_authority.read');
    drafts = [pending];
    post.mockResolvedValue({ data: { version_id: 'v', version_no: 1, replayed: false } });
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole('button', { name: /Publish Training authority/ }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    const [path, body, config] = post.mock.calls[0];
    expect(path).toBe(`/tvet/regulator-authority-drafts/${pending.id}/publications`);
    expect(body).toEqual({
      organization_id: ORG,
      draft_digest: DIGEST,
      intent_id: expect.any(String),
    });
    expect(config).toEqual({ headers: { 'Idempotency-Key': body.intent_id } });
  });

  it('rejects another person\u2019s draft and withdraws its own, each with a reason', async () => {
    admitted.add('tvet.regulator_authority.version');
    admitted.add('tvet.regulator_authority.read');
    drafts = [
      pending,
      {
        ...pending,
        id: '99999999-9999-4999-8999-999999999999',
        subject_name: 'Mine',
        authored_by_caller: true,
      },
    ];
    post.mockResolvedValue({ data: { outcome: 'rejected' } });
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole('button', { name: 'Reject Training authority' }));
    await user.type(screen.getByLabelText(/Reason/), 'Wrong date');
    await user.click(screen.getByRole('button', { name: 'Confirm rejection' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0][0]).toBe(`/tvet/regulator-authority-drafts/${pending.id}/endings`);
    expect(post.mock.calls[0][1]).toMatchObject({
      outcome: 'rejected',
      reason: 'Wrong date',
      draft_digest: DIGEST,
    });
    await user.click(screen.getByRole('button', { name: 'Withdraw Mine' }));
    await user.type(screen.getByLabelText(/Reason/), 'Typo');
    await user.click(screen.getByRole('button', { name: 'Confirm withdrawal' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][1]).toMatchObject({ outcome: 'withdrawn', reason: 'Typo' });
  });

  it('shows a stale draft as out of date, with withdrawal as its only act', async () => {
    admitted.add('tvet.regulator_authority.version');
    admitted.add('tvet.regulator_authority.read');
    drafts = [{ ...pending, authored_by_caller: true, current: false }];
    open();
    expect(await screen.findByText(/Out of date/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Withdraw Training authority' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Publish|Reject/ })).not.toBeInTheDocument();
  });

  it('says a published version is recorded by the school, and picks it from a list to revise', async () => {
    admitted.add('tvet.regulator_authority.version');
    admitted.add('tvet.regulator_authority.read');
    versions = [
      {
        id: 'v1',
        organization_id: ORG,
        version_no: 2,
        supersedes_id: null,
        source_document_ref: 'Gazette notice 12',
        created_at: '2026-01-01T00:00:00.000Z',
        regulator_id: pending.subject_id,
        regulator_name: 'Training authority',
        jurisdiction_country: 'KE',
        effective_from: '2026-01-01',
      },
    ];
    post.mockResolvedValue({ data: pending });
    const user = userEvent.setup();
    open();
    expect((await screen.findAllByText(/recorded by the school/i)).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('combobox', { name: /Regulator to record/ }));
    await user.click(await screen.findByRole('option', { name: 'Training authority' }));
    await user.type(screen.getByLabelText(/Country code/), 'KE');
    await user.type(screen.getByLabelText(/In force from/), '2026-02-01');
    await user.type(screen.getAllByLabelText(/Document reference/)[0], 'Notice 13');
    await user.type(screen.getAllByLabelText(/Document date/)[0], '2026-01-15');
    await user.click(screen.getByRole('button', { name: 'Save regulator draft' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][0]).toBe(`/tvet/regulators/${pending.subject_id}/authority-drafts`);
    expect(post.mock.calls[0][1]).toMatchObject({ base_version_no: 2 });
  });

  it('drafts an accreditor vocabulary from plain lines', async () => {
    admitted.add('tvet.accreditor_vocabulary.version');
    admitted.add('tvet.accreditor_vocabulary.read');
    post.mockResolvedValue({ data: pending });
    const user = userEvent.setup();
    open();
    await user.type(await screen.findByLabelText(/Accreditor name/), 'Accreditor');
    await user.type(screen.getByLabelText(/Competencies/), 'W1, Welding');
    await user.type(screen.getByLabelText(/Result terms/), 'C, Competent{enter}NYC, Not yet');
    await user.type(screen.getByLabelText(/Document reference/), 'Scheme 3');
    await user.type(screen.getByLabelText(/Document date/), '2025-11-30');
    await user.click(screen.getByRole('button', { name: 'Save accreditor draft' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][0]).toMatch(
      /^\/tvet\/accreditors\/[0-9a-f-]{36}\/vocabulary-drafts$/
    );
    expect(post.mock.calls[0][1]).toMatchObject({
      competencies: [{ code: 'W1', title: 'Welding', status: 'active' }],
      result_terms: [
        { term: 'C', label: 'Competent' },
        { term: 'NYC', label: 'Not yet' },
      ],
    });
  });

  it('drafts a certification rule from picked programme, authority, vocabulary and terms', async () => {
    admitted.add('tvet.certification_rule.version');
    admitted.add('tvet.certification_rule.read');
    const programme = '55555555-5555-4555-8555-555555555555';
    const common = { organization_id: ORG, version_no: 1, source_document_ref: 'x' };
    const pages: Record<string, unknown[]> = {
      '/tvet/certification-rule-programmes': [{ id: programme, name: 'Welding' }],
      '/tvet/regulator-authority-versions': [
        { ...common, id: 'r1', regulator_id: 'r', regulator_name: 'Training authority' },
      ],
      '/tvet/accreditor-vocabulary-versions': [
        {
          ...common,
          id: 'a1',
          accreditor_id: 'a',
          accreditor_name: 'Accreditor',
          competencies: [],
          result_terms: [
            { term: 'C', label: 'Competent' },
            { term: 'NYC', label: 'Not yet' },
          ],
        },
      ],
    };
    get.mockImplementation((path: string) =>
      Promise.resolve({ data: { items: pages[path] ?? [], next_cursor: null } })
    );
    post.mockResolvedValue({ data: pending });
    const user = userEvent.setup();
    open();
    const pick = async (box: RegExp, option: RegExp) => {
      await user.click(await screen.findByRole('combobox', { name: box }));
      await user.click(await screen.findByRole('option', { name: option }));
    };
    await pick(/^Programme/, /Welding/);
    await pick(/Regulator authority for the rule/, /Training authority/);
    await pick(/Vocabulary for the rule/, /Accreditor/);
    await pick(/Theory is shown by/, /Result terms/);
    await pick(/Theory result terms/, /Competent/);
    await user.keyboard('{Escape}');
    await pick(/Awarded result/, /Competent/);
    await pick(/Not awarded result/, /Not yet/);
    await user.type(screen.getByLabelText(/Document reference/), 'Scheme 3');
    await user.type(screen.getByLabelText(/Document date/), '2025-11-30');
    await user.click(screen.getByRole('button', { name: 'Save certification rule draft' }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][0]).toBe(`/tvet/programmes/${programme}/certification-rule-drafts`);
    expect(post.mock.calls[0][1]).toMatchObject({
      base_version_no: 0,
      regulator_authority_version_id: 'r1',
      accreditor_vocabulary_version_id: 'a1',
      composition_rule: {
        operator: 'all_of',
        components: [{ evidence: 'theory', satisfying_terms: ['C'] }],
        award_term: 'C',
        not_awarded_term: 'NYC',
      },
    });
  });

  it('says a failed draft list could not load and offers a retry', async () => {
    admitted.add('tvet.regulator_authority.version');
    admitted.add('tvet.regulator_authority.read');
    get.mockImplementation((path: string) =>
      path === '/tvet/regulator-authority-drafts'
        ? Promise.reject(refusal(500, 'INTERNAL'))
        : Promise.resolve({ data: { items: [], next_cursor: null } })
    );
    open();
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
