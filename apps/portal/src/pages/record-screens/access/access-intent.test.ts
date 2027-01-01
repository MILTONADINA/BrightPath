import { describe, expect, it } from 'vitest';
import { AccessIntents } from './access-intent';

describe('J145 J146 access intents', () => {
  it('retains one send through whitespace, an undone edit and a lost answer, never across schools', async () => {
    const intents = new AccessIntents();
    const ids: string[] = [];
    const send = (id: string) => {
      ids.push(id);
      return Promise.reject(new Error('lost'));
    };
    const attempt = (reason: string, school = 'a') =>
      intents.run(school, 'draft', { reason }, send).catch(() => false);
    await Promise.all([attempt('why'), attempt('why')]);
    expect(ids).toHaveLength(1);
    await attempt('edit');
    await attempt(' why ');
    await attempt('why', 'b');
    expect(ids[0]).toBe(ids[2]);
    expect(ids[0]).not.toBe(ids[1]);
    expect(ids[0]).not.toBe(ids[3]);
  });
});
