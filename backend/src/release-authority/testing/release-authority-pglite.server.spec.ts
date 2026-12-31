/**
 * The PGlite socket harness speaks the extended query protocol as PostgreSQL
 * does: after a refused statement, ONE ReadyForQuery, at Sync. PGlite adds a
 * second one after the error; a driver that takes the first as its turn sends
 * its next query early and drops the connection, which the route under test
 * answers as 500.
 */
import { Client } from 'pg';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from './release-authority-pglite.fixtures';

jest.setTimeout(120_000);

let db: ReleaseAuthorityDb;

beforeAll(async () => {
  db = await startReleaseAuthorityDb();
});

afterAll(async () => {
  await db?.stop();
});

it('answers one ReadyForQuery per query when a parameterised write is refused', async () => {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query('CREATE TABLE harness_probe (id int PRIMARY KEY)');
  await client.query('INSERT INTO harness_probe VALUES (1)');
  let ready = 0;
  const { connection } = client as unknown as {
    connection: { on(event: string, heard: () => void): void };
  };
  connection.on('readyForQuery', () => (ready += 1));

  await expect(
    client.query('INSERT INTO harness_probe VALUES ($1)', [1]),
  ).rejects.toMatchObject({ code: '23505' });
  // Two more answers, so a stray one has arrived before the count is read.
  await client.query('SELECT $1::int AS n', [2]);
  const last = await client.query('SELECT $1::int AS n', [3]);

  expect(last.rows).toEqual([{ n: 3 }]);
  expect(ready).toBe(3);
  await client.end();
});
