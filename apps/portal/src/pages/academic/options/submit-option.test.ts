import { beforeEach, expect, it, vi } from 'vitest';
import { backendApi } from '@/lib/api/backendApi';
import { submitOption } from './submit-option';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post: vi.fn() } }));
const post = vi.mocked(backendApi.post);
const sent = () =>
  post.mock.calls.map(([, body]) => body as { intent_id: string; name: string; subjects: string[] });
const draft = { organizationId: 'one', name: 'Arts', subjects: ['A', 'B'] };
const lost = () => post.mockRejectedValueOnce(new Error('answer lost'));
beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({} as never);
});

it('J081-AC8 keeps one intent through a lost answer, a trimmed space and an undone edit', async () => {
  lost();
  await expect(submitOption('draft', draft)).rejects.toThrow('answer lost');
  lost();
  await expect(submitOption('draft', { ...draft, name: 'Music' })).rejects.toThrow();
  lost();
  await expect(submitOption('draft', { ...draft, name: ' Arts ' })).rejects.toThrow();
  await submitOption('draft', { ...draft, subjects: ['B', 'A'] });
  const [first, other, spaced, reordered] = sent();
  expect(other.intent_id).not.toBe(first.intent_id);
  expect(spaced).toEqual(first);
  expect(reordered).toEqual(first);
});

it('J081-AC8 gives another school, and a second act after success, a new intent', async () => {
  lost();
  await expect(submitOption('draft', draft)).rejects.toThrow();
  await submitOption('draft', { ...draft, organizationId: 'two' });
  await submitOption('draft', draft);
  await submitOption('draft', draft);
  const ids = sent().map((body) => body.intent_id);
  expect(ids[2]).toBe(ids[0]);
  expect(new Set([ids[0], ids[1], ids[3]]).size).toBe(3);
});
