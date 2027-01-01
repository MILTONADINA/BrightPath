/** AC-J132-4 (feature 33): draft a work-order type; another person publishes the newest draft. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, keyset, ok, renderSecurityOps, UUID_RE } from './security-ops-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

import SecurityWorkOrderTypes from './SecurityWorkOrderTypes';

const draft = (n: number, over: object = {}) => ({
  id: `${n}${n}${n}${n}${n}${n}${n}${n}-2222-4222-8222-222222222222`,
  type_code: 'electrical',
  required_evidence_kinds: ['photo'],
  base_version: 2,
  revision: n,
  drafted_by: 'x',
  created_at: '2026-12-01T08:00:00.000Z',
  ...over,
});
const TYPE = {
  id: '77777777-7777-4777-8777-777777777777',
  type_code: 'electrical',
  version: 2,
  required_evidence_kinds: ['photo'],
  created_at: '2026-11-12T08:00:00.000Z',
};
let drafts = [draft(2), draft(1)];

beforeEach(() => {
  drafts = [draft(2), draft(1)];
  mockGet.mockReset();
  mockPost.mockReset();
  mockPost.mockResolvedValue(ok({}));
  mockGet.mockImplementation((url: string) =>
    Promise.resolve(url.endsWith('/drafts') ? keyset(drafts) : keyset([TYPE]))
  );
});

describe('J132 work-order type drafts', () => {
  it('saves a draft against the version shown, with one intent', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityWorkOrderTypes />);
    await screen.findByText('electrical, version 2');
    await user.type(screen.getByRole('textbox', { name: /Type code/ }), 'electrical');
    await user.type(
      screen.getByRole('textbox', { name: /Completion evidence/ }),
      'photo, sign_off'
    );
    await user.click(screen.getByRole('button', { name: 'Save draft' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/security-ops/work-order-types/drafts');
    expect(body).toMatchObject({
      type_code: 'electrical',
      required_evidence_kinds: ['photo', 'sign_off'],
      expected_version: 2,
    });
    expect(body.intent_id).toMatch(UUID_RE);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('publishes only the newest draft of the version in force', async () => {
    const user = userEvent.setup();
    renderSecurityOps(<SecurityWorkOrderTypes />);
    await user.click(await screen.findByRole('button', { name: 'Publish' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    const [url, body] = mockPost.mock.calls[0];
    expect(url).toBe(`/security-ops/work-order-types/drafts/${draft(2).id}/publish`);
    expect(body.intent_id).toMatch(UUID_RE);
    expect(screen.getAllByRole('button', { name: 'Publish' })).toHaveLength(1);
  });

  it('offers no publication for a draft of an older version', async () => {
    drafts = [draft(1, { base_version: 1 })];
    renderSecurityOps(<SecurityWorkOrderTypes />);
    expect(await screen.findByText('Replaced by a newer draft or version.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
  });

  it('says the drafter cannot publish their own draft', async () => {
    const user = userEvent.setup();
    mockPost.mockRejectedValue(apiError(403, 'SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED'));
    renderSecurityOps(<SecurityWorkOrderTypes />);
    await user.click(await screen.findByRole('button', { name: 'Publish' }));
    expect(
      await screen.findByText('You drafted this type, so another appointed person must publish it.')
    ).toBeInTheDocument();
  });
});
