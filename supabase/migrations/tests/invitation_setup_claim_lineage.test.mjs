import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

// INV-AUTHZ-170: exercise the additive DDL, not a source-text approximation.
// Whole-chain Prisma parity and G3.4 separately prove the real table and ACLs.
test('OWNER-INVITE-002 setup claim migration preserves rows, custody and restricted lineage', async (t) => {
  const db = new PGlite();
  const predecessor = '11111111-1111-4111-8111-111111111111';
  const replacement = '22222222-2222-4222-8222-222222222222';
  const subject = '33333333-3333-4333-8333-333333333333';
  try {
    await db.exec(`
      CREATE TABLE public.identity_invitations (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        state text NOT NULL
      );
      ALTER TABLE public.identity_invitations ENABLE ROW LEVEL SECURITY;
      CREATE ROLE anon;
      CREATE ROLE authenticated;
    `);
    await db.query('INSERT INTO public.identity_invitations VALUES ($1, $1, $2)', [predecessor, 'pending']);
    await db.exec(await readFile(new URL('../20261213090000_invitation_setup_claim_lineage.sql', import.meta.url), 'utf8'));

    await t.test('existing rows are unchanged and all claim columns are nullable', async () => {
      assert.deepEqual((await db.query('SELECT * FROM public.identity_invitations')).rows, [{
        id: predecessor, tenant_id: predecessor, state: 'pending',
        setup_claim_subject_id: null, setup_claimed_at: null, reissued_from: null,
      }]);
      assert.deepEqual((await db.query(`
        SELECT column_name, udt_name, is_nullable FROM information_schema.columns
        WHERE table_name='identity_invitations' AND column_name IN
          ('setup_claim_subject_id', 'setup_claimed_at', 'reissued_from')
        ORDER BY column_name
      `)).rows, [
        { column_name: 'reissued_from', udt_name: 'uuid', is_nullable: 'YES' },
        { column_name: 'setup_claim_subject_id', udt_name: 'uuid', is_nullable: 'YES' },
        { column_name: 'setup_claimed_at', udt_name: 'timestamptz', is_nullable: 'YES' },
      ]);
    });
    await t.test('replacement can inherit only an explicit existing predecessor reference', async () => {
      await db.query(`UPDATE public.identity_invitations SET setup_claim_subject_id=$2,
        setup_claimed_at='2026-12-13T09:00:00Z' WHERE id=$1`, [predecessor, subject]);
      await db.query(`INSERT INTO public.identity_invitations
        SELECT $2, tenant_id, state, setup_claim_subject_id, setup_claimed_at, id
        FROM public.identity_invitations WHERE id=$1`, [predecessor, replacement]);
      assert.deepEqual((await db.query(`SELECT setup_claim_subject_id, reissued_from
        FROM public.identity_invitations WHERE id=$1`, [replacement])).rows, [{
        setup_claim_subject_id: subject, reissued_from: predecessor,
      }]);
      await assert.rejects(db.query(`UPDATE public.identity_invitations SET reissued_from=$2 WHERE id=$1`,
        [replacement, subject]), { code: '23503' });
      await assert.rejects(db.query('DELETE FROM public.identity_invitations WHERE id=$1', [predecessor]),
        { code: '23503' });
      assert.equal((await db.query('SELECT count(*)::int AS n FROM public.identity_invitations')).rows[0].n, 2);
    });
    await t.test('additive columns do not change RLS or grant browser roles table privileges', async () => {
      assert.equal((await db.query(`SELECT relrowsecurity FROM pg_class
        WHERE oid='public.identity_invitations'::regclass`)).rows[0].relrowsecurity, true);
      for (const role of ['anon', 'authenticated']) {
        for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) {
          assert.equal((await db.query(`SELECT has_table_privilege($1,
            'public.identity_invitations', $2) AS allowed`, [role, privilege])).rows[0].allowed, false);
        }
      }
    });
  } finally {
    await db.close();
  }
});
