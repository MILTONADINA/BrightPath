// Run from repo root: node docs/evidence/lms-media-version-key-persistence.mjs
// The media history pages by version number, so one version of one
// material/profile chain must be one row. Whole migration chain in PGlite.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { replayChain } from '../../scripts/lib/pglite-whole-chain-replay.mjs';

const root = resolve(import.meta.dirname, '../..');
const { db, files, failures } = await replayChain(resolve(root, 'supabase/migrations'));
try {
  assert.deepEqual(failures, []);
  console.log(`PASS: PGlite whole-chain replay ${files.length} migrations, zero failures`);
  const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  // Foreign keys are not under test; unique indexes still apply in this mode.
  await db.exec('SET session_replication_role = replica');
  const insert = (school, profile, version) =>
    db.query(
      `INSERT INTO public.lms_media_representations
         (tenant_id, organization_id, material_id, profile_id, codec, container, byte_size, version_no, operation_id)
       VALUES ($1,$2,$3,$4,'h264','mp4',1,$5,'lms.media.representation.record')`,
      [id(1), school, id(3), profile, version],
    );
  await insert(id(2), 'low', 1);
  await insert(id(2), 'low', 2);
  await insert(id(2), 'high', 1);
  await insert(id(4), 'low', 1);
  console.log('PASS: other versions, profiles and schools keep their own numbers');
  await assert.rejects(insert(id(2), 'low', 2), /lms_media_representations_version_key/);
  console.log('PASS: a second row of one chain version is refused');
} finally {
  await db.close();
}
