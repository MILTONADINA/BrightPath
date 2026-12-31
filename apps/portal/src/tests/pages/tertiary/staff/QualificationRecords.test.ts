import { afterEach, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { evidenceChoices, FAMILIES, programmes, send, subjects } from '@/pages/university/governance/qualifications/api';
import { factFields } from '@/pages/university/governance/qualifications/fact-fields';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));
const root = '/university/governance/qualifications';
const grant = 'BP-TERTIARY-QUAL-DRAFTLIST-001';
afterEach(() => vi.clearAllMocks());

it.each(FAMILIES)('opens the menu and retries $id with one school confirmation and unchanged intent', async ({ id }) => {
  expect(opensRoute(root, NAV_OPERATION_BINDINGS[root], new Set([grant]))).toBe(true);
  expect(opensRoute(root, NAV_OPERATION_BINDINGS[root], new Set())).toBe(false);
  const confirm = vi.fn().mockResolvedValue(true);
  const unregister = registerStepUpHandler(confirm);
  try {
    const body = { intent_id: 'draft-1', programme_id: 'p1' };
    transport.post.mockRejectedValueOnce({ response: { data: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } } }).mockResolvedValueOnce({});
    await send(id, 'drafts', body);
    expect(confirm.mock.calls).toEqual([['SCHOOL_DUTY', undefined]]);
    expect(transport.post.mock.calls).toEqual(Array(2).fill([`${root}/${id}/drafts`, body]));
  } finally {
    unregister();
  }
});

it('walks programme, person and evidence pages using the same family authority', async () => {
  const last = { id: 'last', label: 'Last' };
  for (const load of [programmes, () => subjects('achievement'), () => evidenceChoices('prerequisite_waiver', 'p', 's')]) {
    transport.get.mockResolvedValueOnce({ data: { data: Array.from({ length: 100 }, (_, id) => ({ id: String(id), label: 'First' })), next_cursor: '99' } })
      .mockResolvedValueOnce({ data: { data: [last], next_cursor: null } });
    expect((await load()).data[100]).toEqual(last);
  }
  expect(transport.get).toHaveBeenLastCalledWith(`${root}/prerequisite_waiver/subjects`, { params: { programme_id: 'p', subject_id: 's', limit: 100, cursor: '99' } });
  for (const id of ['achievement', 'prerequisite_waiver'] as const) {
    const fields = factFields(id, ['A'], [last]);
    expect(fields.some((f) => f.name.endsWith('_version'))).toBe(false);
    expect(fields.find((f) => f.name.endsWith('_id'))).toMatchObject({ type: 'select', options: [{ value: 'last', label: 'Last' }] });
  }
});
