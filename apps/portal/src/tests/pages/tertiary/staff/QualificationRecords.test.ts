import { afterEach, expect, it, vi } from 'vitest';
import { NAV_OPERATION_BINDINGS, opensRoute } from '@/components/navigation/capability-projection/navOperationBindings';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import { evidenceChoices, FAMILIES, programmes, send, subjects } from '@/pages/university/governance/qualifications/api';
import type { Fact } from '@/pages/university/governance/qualifications/api';
import { factBody, factFields, withdrawable, withdrawalBody } from '@/pages/university/governance/qualifications/fact-fields';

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
    const fields = factFields(id, ['A'], [last], []);
    expect(fields.some((f) => f.name.endsWith('_version'))).toBe(false);
    expect(fields.find((f) => f.name.endsWith('_id'))).toMatchObject({ type: 'select', options: [{ value: 'last', label: 'Last' }] });
  }
});

const waiver = (over: Partial<Fact>): Fact => ({
  id: 'w1', subject_id: 's', criterion: 'A', rule_course_key: 'B', version: 1, state: 'accepted',
  effective_to: '2098-01-01T00:00:00.000Z', reason: 'r', ...over,
});

it('offers one choice per prerequisite and course, and replaces only that course’s record', () => {
  const rules = [
    { id: 'rule-b', label: 'B (v2)', course_key: 'B', prerequisites: ['A', 'Z'] },
    { id: 'rule-c', label: 'C (v1)', course_key: 'C', prerequisites: ['A'] },
  ];
  const pair = factFields('prerequisite_waiver', ['A'], [], rules).find((f) => f.name === 'pair');
  expect(pair?.options?.map((o) => o.label)).toEqual(['A for B (v2)', 'A for C (v1)']);
  const values = { pair: pair!.options![1].value, state: 'accepted', effective_to: '2098-01-01T00:00', reason: 'r', evidence: 'x', evidence_id: 'e' };
  const history = [waiver({}), waiver({ id: 'w2', rule_course_key: 'C' })];
  expect(factBody('prerequisite_waiver', values, history, rules)).toMatchObject({ criterion: 'A', rule_id: 'rule-c', supersedes_id: 'w2', evidence_id: 'e' });
  expect(factBody('prerequisite_waiver', values, history.slice(0, 1), rules).supersedes_id).toBeNull();
});

it('withdraws only the newest accepted record in force, with its own dates and no new evidence', () => {
  const now = new Date('2027-01-01T00:00:00Z');
  const first = waiver({});
  expect(withdrawable(first, [first, waiver({ id: 'c', rule_course_key: 'C', version: 5 })], now)).toBe(true);
  expect(withdrawable(first, [waiver({ id: 'w2', version: 2, state: 'revoked' }), first], now)).toBe(false);
  expect(withdrawable(waiver({ state: 'rejected' }), [], now)).toBe(false);
  expect(withdrawable(waiver({ effective_to: '2026-01-01T00:00:00Z' }), [], now)).toBe(false);
  expect(withdrawalBody(first, { reason: 'ended', evidence: 'letter' })).toEqual({
    criterion: 'A', state: 'revoked', effective_to: first.effective_to, reason: 'ended', evidence: ['letter'], supersedes_id: 'w1',
  });
});
