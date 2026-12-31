import { resolveSubjectCtx } from './alumni-consent-context.helper';
import {
  makeFakePrisma,
  seedAlumnus,
  TENANT,
  USER,
  ROW_NOW,
  ROW_WINDOW,
} from './alumni-consent-fake.spec-helper';
import {
  putPurposeGrant,
  revokePurposeGrant,
} from './alumni-purpose-grants.helper';
import {
  putFieldVisibility,
  revokeFieldVisibility,
} from './alumni-field-visibility.helper';

async function world() {
  const db = makeFakePrisma();
  const deps = seedAlumnus(db, ROW_NOW);
  const ctx = await resolveSubjectCtx(deps, TENANT, USER);
  return { db, deps, ctx };
}

const input = {
  ...ROW_WINDOW,
  audience: 'STAFF' as const,
  purpose: 'RESEARCH' as const,
  expected_version: 0,
  intent_id: 'idem-0001',
};
const reused = {
  response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
};

// J181/J182: a receipt binds the exact choice, not just its partition.
describe.each(['purpose', 'field'] as const)(
  '%s grant receipt binding',
  (stream) => {
    async function setup() {
      const w = await world();
      const put = (body: typeof input) =>
        stream === 'purpose'
          ? putPurposeGrant(w.deps, w.ctx, 'RESEARCH', body)
          : putFieldVisibility(w.deps, w.ctx, 'INDUSTRY', body);
      const revoke = (body: { intent_id: string; expected_version: number }) =>
        stream === 'purpose'
          ? revokePurposeGrant(w.deps, w.ctx, 'RESEARCH', body)
          : revokeFieldVisibility(w.deps, w.ctx, 'INDUSTRY', {
              ...input,
              ...body,
            });
      const table =
        stream === 'purpose'
          ? w.db.alumni_purpose_grants
          : w.db.alumni_field_visibility_grants;
      return { ...w, put, revoke, table };
    }

    it.each([
      { window_start: new Date('2026-11-02T00:00:00Z') },
      { window_end: new Date('2028-11-01T00:00:00Z') },
      { expected_version: 1 },
    ])(
      'rejects a changed receipt payload %p without another write',
      async (change) => {
        const { put, table, deps } = await setup();
        await put(input);
        await expect(put({ ...input, ...change })).rejects.toMatchObject(
          reused,
        );
        expect(table.rows).toHaveLength(1);
        expect(deps.auditMock.logAwait).toHaveBeenCalledTimes(1);
      },
    );

    it('does not acknowledge a withdrawal using the original grant intent', async () => {
      const { put, revoke, table } = await setup();
      await put(input);
      await expect(
        revoke({ intent_id: input.intent_id, expected_version: 0 }),
      ).rejects.toMatchObject(reused);
      expect(table.rows).toHaveLength(1);
      expect(table.rows[0].revoked_at).toBeNull();
    });

    it('does not acknowledge a grant using a withdrawal intent', async () => {
      const { put, revoke, table } = await setup();
      await put(input);
      const withdrawn = { intent_id: 'idem-0002', expected_version: 1 };
      await revoke(withdrawn);
      await expect(put({ ...input, ...withdrawn })).rejects.toMatchObject(
        reused,
      );
      expect(table.rows).toHaveLength(2);
      expect(table.rows[1].revoked_at).toEqual(ROW_NOW);
    });

    it('replays the original grant and withdrawal after expiry without duplicating effects', async () => {
      const { put, revoke, table, deps } = await setup();
      const granted = await put(input);
      const withdrawn = { intent_id: 'idem-0002', expected_version: 1 };
      const receipt = await revoke(withdrawn);
      deps.now = () => new Date('2028-12-01T00:00:00Z');
      await expect(
        put({ ...input, window_end: new Date('2027-10-01T00:00:00Z') }),
      ).rejects.toMatchObject(reused);
      expect(await revoke(withdrawn)).toEqual(receipt);
      expect(await put(input)).toMatchObject({
        version: granted.version,
        state: 'EXPIRED',
      });
      expect(table.rows).toHaveLength(2);
      expect(deps.auditMock.logAwait).toHaveBeenCalledTimes(2);
    });

    it('rejects a different actor reusing the same subject receipt', async () => {
      const { put, table, ctx } = await setup();
      await put(input);
      ctx.actorUserId = 'different-user';
      await expect(put(input)).rejects.toMatchObject(reused);
      expect(table.rows).toHaveLength(1);
    });
  },
);
