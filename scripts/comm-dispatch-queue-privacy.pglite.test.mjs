import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { URL } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

const migration = new URL(
  '../supabase/migrations/20261208053000_comm_dispatch_reference_queue_privacy.sql',
  import.meta.url
);
const operation = '55555555-5555-4555-8555-555555555555';

async function fixture(run) {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE TABLE public.comm_messages (id integer PRIMARY KEY, body_sanitized text NOT NULL);
      CREATE TABLE public.comm_outbox (id integer PRIMARY KEY, recipient_operation_id uuid, body text NOT NULL);
      INSERT INTO public.comm_messages VALUES (1, 'Meeting tomorrow');
      INSERT INTO public.comm_outbox VALUES (1, '${operation}', 'Meeting tomorrow'), (2, NULL, 'Legacy SMS');
    `);
    await db.exec(await readFile(migration, 'utf8'));
    await run(db);
  } finally {
    await db.close();
  }
}

test('FR-023 forward migration removes reference queue content, not accepted content or legacy SMS', async () => {
  await fixture(async (db) => {
    assert.deepEqual((await db.query('SELECT * FROM public.comm_outbox ORDER BY id')).rows, [
      { id: 1, recipient_operation_id: operation, body: null },
      { id: 2, recipient_operation_id: null, body: 'Legacy SMS' },
    ]);
    assert.deepEqual((await db.query('SELECT * FROM public.comm_messages')).rows, [
      { id: 1, body_sanitized: 'Meeting tomorrow' },
    ]);
  });
});

test('FR-023 database rejects content-bearing reference inserts and updates while admitting reference-only rows', async () => {
  await fixture(async (db) => {
    await db.exec(
      `INSERT INTO public.comm_outbox (id, recipient_operation_id) VALUES (3, '${operation}')`
    );
    assert.equal(
      (await db.query('SELECT body FROM public.comm_outbox WHERE id = 3')).rows[0].body,
      null
    );
    await assert.rejects(
      db.exec(`INSERT INTO public.comm_outbox VALUES (4, '${operation}', 'Leaked body')`),
      /comm_outbox_reference_body_check/
    );
    await assert.rejects(
      db.exec("UPDATE public.comm_outbox SET body = 'Leaked body' WHERE id = 1"),
      /comm_outbox_reference_body_check/
    );
    await assert.rejects(
      db.exec('INSERT INTO public.comm_outbox (id) VALUES (5)'),
      /comm_outbox_reference_body_check/
    );
    await db.exec("INSERT INTO public.comm_outbox VALUES (6, NULL, 'Another legacy SMS')");
    assert.equal(
      (await db.query('SELECT count(*)::int AS count FROM public.comm_outbox')).rows[0].count,
      4
    );
  });
});
