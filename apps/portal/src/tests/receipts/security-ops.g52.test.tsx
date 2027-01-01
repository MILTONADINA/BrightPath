/**
 * G5.2 / INV-VERIFY-191, feature 33 security records: after a 5xx, a 408, a
 * lost answer and a coded refusal the same content is sent with the same intent.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactElement } from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  apiError,
  keyset,
  renderSecurityOps,
} from '@/pages/support/security-ops/security-ops-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));

import { SecurityEntryProcedureDraftItem } from '@/pages/support/security-ops/SecurityEntryProcedureDraftItem';
import { SecurityEntryProcedureForm } from '@/pages/support/security-ops/SecurityEntryProcedureForm';
import { SecurityRetentionPolicyDraftItem } from '@/pages/support/security-ops/SecurityRetentionPolicyDraftItem';
import { SecurityRetentionPolicyForm } from '@/pages/support/security-ops/SecurityRetentionPolicyForm';
import { SecurityWorkOrderTypeDrafts } from '@/pages/support/security-ops/SecurityWorkOrderTypeDrafts';

type User = ReturnType<typeof userEvent.setup>;
const click = (user: User, name: string) => user.click(screen.getByRole('button', { name }));
const box = (name: RegExp) => screen.getByRole('textbox', { name });
const DRAFT = { id: 'd1', reason: 'r', created_at: '2026-12-01T08:00:00.000Z' };

const UNITS: [string, ReactElement, (user: User) => Promise<void>][] = [
  [
    'an entry procedure draft',
    <SecurityEntryProcedureForm />,
    async (user) => {
      await user.type(box(/Retention class/), 'visitor');
      await user.type(screen.getByRole('spinbutton'), '0');
      await user.type(box(/Reason for this draft/), 'rule');
    },
  ],
  [
    'an entry procedure publication',
    <SecurityEntryProcedureDraftItem
      newest
      draft={{ ...DRAFT, required_fields: [], retention_class: 'c', day_boundary_minutes: 0 }}
    />,
    async (user) => user.type(box(/Reason for publishing/), 'ok'),
  ],
  [
    'a retention policy draft',
    <SecurityRetentionPolicyForm />,
    async (user) => {
      await user.type(box(/Retention class/), 'visitor');
      await user.type(screen.getByRole('spinbutton'), '30');
      await user.type(box(/Reason for this draft/), 'rule');
    },
  ],
  [
    'a retention policy publication',
    <SecurityRetentionPolicyDraftItem
      newest
      draft={{ ...DRAFT, record_kind: 'visitor_entry', retention_class: 'c', period_days: 3 }}
    />,
    async (user) => user.type(box(/Reason for publishing/), 'ok'),
  ],
  [
    'a work-order type draft',
    <SecurityWorkOrderTypeDrafts published={new Map()} />,
    async (user) => {
      await user.type(box(/Type code/), 'electrical');
      await user.type(box(/Completion evidence/), 'photo');
    },
  ],
];

const FAILURES = [
  ['a 503', () => apiError(503, 'SERVICE.UNAVAILABLE')],
  ['a 408', () => apiError(408, 'REQUEST.TIMEOUT')],
  ['no answer', () => Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
  ['a coded 409', () => apiError(409, 'SECURITY.VERSION.STALE')],
] as const;

describe('security record receipts (G5.2)', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    api.get.mockResolvedValue(keyset([]));
  });

  it.each(UNITS)(
    '%s is sent with one intent through every unknown outcome',
    async (_n, ui, fill) => {
      const user = userEvent.setup();
      renderSecurityOps(ui);
      await fill(user);
      const name = screen.queryByRole('button', { name: 'Publish' }) ? 'Publish' : 'Save draft';
      for (const [index, [, failure]] of FAILURES.entries()) {
        api.post.mockRejectedValueOnce(failure());
        await waitFor(() => expect(screen.getByRole('button', { name })).toBeEnabled());
        await click(user, name);
        await waitFor(() => expect(api.post).toHaveBeenCalledTimes(index + 1));
      }
      const sent = api.post.mock.calls.map((call) => [
        call[1].intent_id,
        call[2].headers['Idempotency-Key'],
      ]);
      expect(new Set(sent.map(String)).size).toBe(1);
      expect(sent[0][0]).toBe(sent[0][1]);
    }
  );
});
