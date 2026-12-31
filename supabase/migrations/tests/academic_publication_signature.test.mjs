import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import test from 'node:test';
import { replayChain } from '../../../scripts/lib/pglite-whole-chain-replay.mjs';

test('FR-025 only another person signs the newest immutable authored draft', async (t) => {
  const { db, failures } = await replayChain(join(import.meta.dirname, '..'));
  t.after(() => db.close());
  assert.deepEqual(failures, []);
  const tenant = randomUUID();
  const school = randomUUID();
  const author = randomUUID();
  const reviewer = randomUUID();
  await db.exec(`BEGIN;
    INSERT INTO public.tenants (id, name, slug, type, country_code)
      VALUES ('${tenant}', 'Policy', 'policy-${tenant}', 'school', 'KE');
    INSERT INTO public.organizations (id, tenant_id, name, type)
      VALUES ('${school}', '${tenant}', 'School', 'school');
    INSERT INTO public.schools (tenant_id, organization_id, name, level)
      VALUES ('${tenant}', '${school}', 'School', 'secondary');
    COMMIT;`);
  const save = (version, by) => db.query(`INSERT INTO public.academic_publication_policies
    (tenant_id, organization_id, version, drafted_by, moderation_required, appeal_enabled)
    VALUES ($1, $2, $3, $4, false, false)`, [tenant, school, version, by]);
  const sign = (version, by) => db.query(`UPDATE public.academic_publication_policies
    SET signed_by=$4, signed_at=now() WHERE tenant_id=$1 AND organization_id=$2 AND version=$3
    RETURNING version`, [tenant, school, version, by]);
  await save(1, null);
  await assert.rejects(sign(1, reviewer), /new draft/i);
  await save(2, author);
  await assert.rejects(db.query(`UPDATE public.academic_publication_policies
    SET bulk_grade_draft_enabled=true WHERE tenant_id=$1 AND organization_id=$2 AND version=2`,
  [tenant, school]), /new draft/i);
  await save(3, author);
  await assert.rejects(sign(2, reviewer), /newest/i);
  await assert.rejects(sign(3, author), /second_signer|another person/i);
  assert.deepEqual((await sign(3, reviewer)).rows, [{ version: 3 }]);
  await assert.rejects(sign(3, author), /signed/i);
});
