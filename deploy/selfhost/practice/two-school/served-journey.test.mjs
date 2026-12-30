// The two-school journey over the real routes: the whole AppModule and the
// replayed migration chain in this process. The stages that bind run with the
// driver's own assertions; the rest are pinned where the product stops today.
import { openRouteStack } from './stack.routes.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { expireTrial, journeyContext, openSchools, runWorkloads, twoSchoolJourney } from './journey.mjs';
import { testFounders } from './stack.fake.mjs';

test('two schools over the real routes, as far as the product binds them', { timeout: 240_000 }, async (t) => {
  const route = await openRouteStack();
  t.after(() => route.close());
  const { stack, pg, send, bearer, data } = route;
  // The same two synthetic people, with an address and password the real routes accept.
  const founders = testFounders().map((founder, index) => ({ ...founder,
    email: `founder-${index}@example.test`, password: ['Test', 'only', '0001', '!'].join('-') }));
  const context = await journeyContext({ stack, founders });
  let schools;

  await t.test('the whole journey is not claimed: no payment provider is wired', async () => {
    await assert.rejects(twoSchoolJourney({ stack, founders }), /PRACTICE_EMPTY_DATABASE_REQUIRED/);
    assert.deepEqual(await context.call('describe'),
      { runtime: 'practice', database: 'empty', clock: 'stack-test-clock', providers: [] });
  });

  await t.test('two founders sign up from an empty database and hold separate schools on a 30 day trial', async () => {
    schools = await openSchools(context, await context.call('clockRead'));
    const { rows: [labels] } = await pg.query('SELECT count(*)::int n FROM user_roles');
    assert.equal(labels.n, 0, 'the founders are admitted by stored grants only');
  });

  await t.test('neither founder reads the other school, whatever the request names', async () => {
    for (const [index, school] of schools.entries()) {
      const foreign = schools[1 - index];
      const named = `?school_id=${foreign.schoolId}&tenant_id=${foreign.tenantId}`;
      const headers = await bearer(school.session);
      const offer = data(await send('get', `/practice/school-offer${named}`, { headers, expect: [200] }));
      assert.equal(offer.school_ref, school.schoolId);
      const view = data(await send('get', `/practice/school-standing${named}`, { headers, expect: [200] }));
      assert.equal(Date.parse(view.trialEndsAt), school.trialEnd);
    }
  });

  await t.test('a class cannot be written: the signed-up school has no institution level', async () => {
    await assert.rejects(runWorkloads(context, schools), (error) => error.notBound === 'writeRecord'
      && error.message.includes('ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE'));
  });

  await t.test('at day thirty both schools are read-only on a real write route and keep their reads', async () => {
    await expireTrial(context, schools[0]);
    await context.state(schools[1], 'read-only');
    for (const school of schools) {
      assert.deepEqual(await context.call('writeRecord', school.session, { intent: 'closed', kind: 'class' }),
        { refused: 'READ_ONLY' });
      const headers = await bearer(school.session);
      assert.equal(data(await send('get', '/practice/school-standing', { headers, expect: [200] })).state, 'read_only');
      await send('get', '/practice/school-offer', { headers, expect: [200] });
    }
  });
});
