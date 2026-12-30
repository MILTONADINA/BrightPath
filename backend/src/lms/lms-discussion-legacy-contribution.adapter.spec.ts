import { Prisma } from '@prisma/client';
import { LmsDiscussionLegacyContributionAdapter } from './lms-discussion-legacy-contribution.adapter';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const CLASS = '00000000-0000-4000-8000-0000000000c1';

type Call = { text: string; values: unknown[] };

/** A tx double whose tagged-template raw calls are recorded as SQL text and bound values. */
function mkTx(results: unknown[] = []) {
  const calls: Call[] = [];
  const next = () => results.shift();
  const record = (strings: TemplateStringsArray, values: unknown[]) => {
    calls.push({ text: strings.join('?'), values });
    return next();
  };
  const tx = {
    $queryRaw: jest.fn((s: TemplateStringsArray, ...v: unknown[]) =>
      Promise.resolve(record(s, v)),
    ),
    $executeRaw: jest.fn((s: TemplateStringsArray, ...v: unknown[]) =>
      Promise.resolve(record(s, v)),
    ),
  };
  return { tx: tx as never, calls };
}

const adapter = new LmsDiscussionLegacyContributionAdapter();

const postRow = (over: Record<string, unknown> = {}) => ({
  id: 'p1',
  forum_id: 'f1',
  topic_id: 'p0',
  parent_post_id: 'p0',
  author_id: 'u1',
  organization_id: SCHOOL,
  class_id: CLASS,
  is_locked: false,
  created_at: new Date('2026-11-01T00:00:00Z'),
  ...over,
});

describe('LmsDiscussionLegacyContributionAdapter', () => {
  describe('findForum', () => {
    it('binds the tenant and the school set and maps the row', async () => {
      const { tx, calls } = mkTx([
        [
          {
            id: 'f1',
            organization_id: SCHOOL,
            class_id: CLASS,
            is_locked: true,
          },
        ],
      ]);
      const out = await adapter.findForum(tx, TENANT, [SCHOOL], 'f1');
      expect(out).toEqual({
        id: 'f1',
        organizationId: SCHOOL,
        classId: CLASS,
        forumLocked: true,
      });
      expect(calls[0].text).toContain('f.tenant_id =');
      expect(calls[0].text).toContain('c.organization_id = ANY');
      expect(calls[0].values).toEqual(['f1', TENANT, [SCHOOL]]);
    });

    it('answers null for a forum outside the tenant or schools', async () => {
      const { tx } = mkTx([[]]);
      expect(await adapter.findForum(tx, TENANT, [SCHOOL], 'f1')).toBeNull();
    });
  });

  describe('findContribution', () => {
    it('maps the legacy row to a contribution reference', async () => {
      const { tx, calls } = mkTx([[postRow()]]);
      const out = await adapter.findContribution(tx, TENANT, [SCHOOL], 'p1');
      expect(out).toEqual({
        id: 'p1',
        forumId: 'f1',
        topicId: 'p0',
        parentId: 'p0',
        authorId: 'u1',
        organizationId: SCHOOL,
        classId: CLASS,
        forumLocked: false,
        createdAt: new Date('2026-11-01T00:00:00Z'),
      });
      expect(calls[0].values).toContain(TENANT);
      expect(calls[0].values).toContainEqual([SCHOOL]);
    });

    it('answers null when absent', async () => {
      const { tx } = mkTx([[]]);
      expect(
        await adapter.findContribution(tx, TENANT, [SCHOOL], 'p1'),
      ).toBeNull();
    });

    it('answers null when the root of the thread cannot be resolved', async () => {
      const { tx } = mkTx([[postRow({ topic_id: null })]]);
      expect(
        await adapter.findContribution(tx, TENANT, [SCHOOL], 'p1'),
      ).toBeNull();
    });
  });

  it('lockThread locks the topic row within the tenant', async () => {
    const { tx, calls } = mkTx([[]]);
    await adapter.lockThread(tx, TENANT, 'p0');
    expect(calls[0].text).toContain('FOR UPDATE');
    expect(calls[0].values).toEqual(['p0', TENANT]);
  });

  describe('audience', () => {
    it('isCurrentAudience is true when the actor appears in the audience', async () => {
      const { tx, calls } = mkTx([[{ ok: 1 }]]);
      expect(
        await adapter.isCurrentAudience(tx, TENANT, SCHOOL, CLASS, 'actor'),
      ).toBe(true);
      const sql = calls[0].values[0] as Prisma.Sql;
      expect(sql.values).toEqual(
        expect.arrayContaining([CLASS, TENANT, SCHOOL]),
      );
      expect(calls[0].values[1]).toBe('actor');
    });

    it('isCurrentAudience is false for someone who left the audience', async () => {
      const { tx } = mkTx([[]]);
      expect(
        await adapter.isCurrentAudience(tx, TENANT, SCHOOL, CLASS, 'gone'),
      ).toBe(false);
    });

    it('currentAudience returns the distinct profile ids, bounded', async () => {
      const { tx, calls } = mkTx([[{ profile_id: 'a' }, { profile_id: 'b' }]]);
      expect(await adapter.currentAudience(tx, TENANT, SCHOOL, CLASS)).toEqual([
        'a',
        'b',
      ]);
      expect(calls[0].values[calls[0].values.length - 1]).toBe(5000);
    });
  });

  it('insertContribution inserts under the tenant and returns the new id', async () => {
    const { tx, calls } = mkTx([[{ id: 'new-1' }]]);
    const id = await adapter.insertContribution(tx, {
      tenantId: TENANT,
      forumId: 'f1',
      parentId: 'p0',
      authorId: 'u1',
      body: 'hello',
    } as never);
    expect(id).toBe('new-1');
    expect(calls[0].values).toEqual([TENANT, 'f1', 'p0', 'u1', 'hello']);
  });

  describe('listThread', () => {
    it('starts from the epoch without a cursor and maps bodies', async () => {
      const { tx, calls } = mkTx([
        [postRow({ content: 'hi' }), postRow({ id: 'p2' })],
      ]);
      const out = await adapter.listThread(tx, TENANT, SCHOOL, 'p0', null, 10);
      expect(out.map((r) => r.body)).toEqual(['hi', '']);
      expect(calls[0].values).toContainEqual(new Date(0));
      expect(calls[0].values).toContain('00000000-0000-0000-0000-000000000000');
      expect(calls[0].values[calls[0].values.length - 1]).toBe(10);
    });

    it('resumes after the keyset cursor', async () => {
      const { tx, calls } = mkTx([[]]);
      const at = new Date('2026-11-02T00:00:00Z');
      await adapter.listThread(
        tx,
        TENANT,
        SCHOOL,
        'p0',
        { createdAt: at, id: 'p5' },
        5,
      );
      expect(calls[0].values).toContainEqual(at);
      expect(calls[0].values).toContain('p5');
    });
  });

  describe('descendantsOf', () => {
    it('does not query for an empty id set', async () => {
      const { tx, calls } = mkTx();
      expect(await adapter.descendantsOf(tx, TENANT, SCHOOL, [])).toEqual([]);
      expect(calls).toHaveLength(0);
    });

    it('returns descendant ids scoped to tenant and school', async () => {
      const { tx, calls } = mkTx([[{ id: 'd1' }, { id: 'd2' }]]);
      expect(await adapter.descendantsOf(tx, TENANT, SCHOOL, ['p0'])).toEqual([
        'd1',
        'd2',
      ]);
      expect(calls[0].values).toContainEqual(['p0']);
      expect(calls[0].values).toContain(SCHOOL);
    });
  });

  describe('redactContribution', () => {
    it('reports true when a row in the school was redacted', async () => {
      const { tx, calls } = mkTx([1]);
      expect(await adapter.redactContribution(tx, TENANT, SCHOOL, 'p1')).toBe(
        true,
      );
      expect(calls[0].values[0]).toBe(
        '[removed under an approved retention plan]',
      );
      expect(calls[0].values).toEqual(
        expect.arrayContaining(['p1', TENANT, SCHOOL]),
      );
    });

    it('reports false when nothing matched (other school or tenant)', async () => {
      const { tx } = mkTx([0]);
      expect(await adapter.redactContribution(tx, TENANT, SCHOOL, 'p1')).toBe(
        false,
      );
    });
  });
});
