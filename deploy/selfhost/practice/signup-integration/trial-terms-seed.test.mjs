// INV-AUTHZ-561: the practice runtime is complete from tracked seed. The tracked
// trial terms seed publishes the three price list kinds (PROVISIONAL), and the
// module's own trial terms binding then reads them. Without it, nothing is read.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { replayChain } from '../../../../scripts/lib/pglite-whole-chain-replay.mjs';
import { prismaFake } from './prisma.fake.mjs';

const require = createRequire(new URL('../../../../backend/package.json', import.meta.url));
require('ts-node').register({ transpileOnly: true,
  project: fileURLToPath(new URL('../../../../backend/tsconfig.json', import.meta.url)) });
const load = (path) => require(fileURLToPath(new URL(`../../../../backend/src/${path}`, import.meta.url)));
const { ApprovedPriceReader } = load('platform-pricing/approved-price.reader.ts');
const { priceListSignupTrialTerms } = load('signup-integration/signup-price-list-terms.helper.ts');

const seed = () => readFileSync(new URL('../signup-trial-terms.sql', import.meta.url), 'utf8');

test('the tracked practice seed publishes the trial terms sign-up reads', { timeout: 240_000 }, async (t) => {
  const replay = await replayChain(new URL('../../../../supabase/migrations', import.meta.url).pathname);
  const pg = replay.db;
  t.after(() => pg.close());
  assert.deepEqual(replay.failures, []);
  await pg.exec("SET TIME ZONE 'UTC'");
  const db = { $queryRaw: prismaFake(pg).tx.$queryRaw };
  const terms = priceListSignupTrialTerms(new ApprovedPriceReader(db));
  const approvals = async () => (await pg.query(`SELECT a.kind, a.approved_by <> a.drafted_by AS two
    FROM public.platform_price_approvals a ORDER BY a.kind`)).rows;

  assert.equal(await terms.read(db, 'KE'), null);
  await pg.exec(seed());
  // Published a moment ahead of the clock, as the product's approval requires.
  await new Promise((done) => setTimeout(done, 1_500));
  const read = await terms.read(db, 'KE');
  assert.equal(read?.length_days, 30);
  const published = [{ kind: 'price_list', two: true }, { kind: 'region_map', two: true }, { kind: 'trial_terms', two: true }];
  assert.deepEqual(await approvals(), published);
  await pg.exec(seed());
  assert.deepEqual(await approvals(), published);
});
