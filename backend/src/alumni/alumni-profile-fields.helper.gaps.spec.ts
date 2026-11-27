import {
  makeFakePrisma,
  seedAlumnus,
  TENANT,
  USER,
} from './alumni-consent-fake.spec-helper';
import { resolveSubjectCtx } from './alumni-consent-context.helper';
import { putExternalLink, putFreeText } from './alumni-profile-fields.helper';

const NOW = new Date('2026-11-10T12:00:00Z');

async function setup() {
  const db = makeFakePrisma();
  const deps = { ...seedAlumnus(db, NOW) };
  const ctx = await resolveSubjectCtx(deps, TENANT, USER);
  return { db, deps, ctx };
}
const link = (over = {}) => ({
  destination_class: 'LINKEDIN',
  url: 'https://www.linkedin.com/in/ama',
  intent_id: 'l1',
  expected_version: 0,
  ...over,
});

describe('profile fields: replay, version conflict and actor gates', () => {
  it('replays the same free-text intent without writing a second version', async () => {
    const { db, deps, ctx } = await setup();
    const first = await putFreeText(deps, ctx, 'BIO', {
      body: 'Hello',
      intent_id: 'f1',
      expected_version: 0,
    });
    const rowsAfterFirst = db.alumni_free_text.rows.length;
    const again = await putFreeText(deps, ctx, 'BIO', {
      body: 'Hello',
      intent_id: 'f1',
      expected_version: 0,
    });
    expect(again).toEqual(first);
    expect(db.alumni_free_text.rows).toHaveLength(rowsAfterFirst);
  });

  it('rejects a free-text write whose expected version is stale and reports the current version', async () => {
    const { db, deps, ctx } = await setup();
    await putFreeText(deps, ctx, 'BIO', {
      body: 'One',
      intent_id: 'f1',
      expected_version: 0,
    });
    const before = db.alumni_free_text.rows.length;
    await expect(
      putFreeText(deps, ctx, 'BIO', {
        body: 'Two',
        intent_id: 'f2',
        expected_version: 0,
      }),
    ).rejects.toMatchObject({
      message: 'The text changed since it was read',
    });
    expect(db.alumni_free_text.rows).toHaveLength(before);
  });

  it('refuses an external link from staff', async () => {
    const { deps, ctx } = await setup();
    await expect(
      putExternalLink(deps, { ...ctx, actorKind: 'STAFF' as const }, link()),
    ).rejects.toMatchObject({
      message: 'Only the alumnus can set their external profile link',
    });
  });

  it('replays the same external-link intent and rejects a stale expected version', async () => {
    const { db, deps, ctx } = await setup();
    const first = await putExternalLink(deps, ctx, link());
    const rows = db.alumni_external_profiles.rows.length;
    expect(await putExternalLink(deps, ctx, link())).toEqual(first);
    expect(db.alumni_external_profiles.rows).toHaveLength(rows);
    await expect(
      putExternalLink(
        deps,
        ctx,
        link({ intent_id: 'l2', expected_version: 0 }),
      ),
    ).rejects.toMatchObject({
      message: 'The link changed since it was read',
    });
    expect(db.alumni_external_profiles.rows).toHaveLength(rows);
  });
});
