import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';

// BP-BOARDING-HANDOVER-001 / FR-007: no revoke operation exists for recipient
// authorizations, so the status CHECK admits only 'active' and 'disputed'.

const here = dirname(fileURLToPath(import.meta.url));
const migrationPath = join(
  here,
  '..',
  '20261110124110_boarding_recipient_status_no_revoked.sql',
);

const T = '10000000-0000-4000-8000-000000000001';
const S = '20000000-0000-4000-8000-000000000001';
const ORG = '31000000-0000-4000-8000-000000000001';
const ACTOR = '40000000-0000-4000-8000-000000000001';

// The pre-migration table shape: the status CHECK still admits 'revoked'.
const schema = `
  CREATE TABLE public.tenants (id uuid PRIMARY KEY);
  CREATE TABLE public.students (id uuid PRIMARY KEY);
  INSERT INTO public.tenants VALUES ('${T}');
  INSERT INTO public.students VALUES ('${S}');
  CREATE TABLE public.boarding_recipient_authorizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL,
    student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
    recipient_name VARCHAR(255) NOT NULL,
    recipient_relationship VARCHAR(100) NOT NULL,
    recipient_user_id UUID,
    intent_id UUID NOT NULL,
    intent_digest VARCHAR(64) NOT NULL,
    authorized_by UUID NOT NULL,
    authorized_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    disputed_by UUID,
    disputed_at TIMESTAMPTZ,
    CONSTRAINT boarding_recipient_authorizations_status_check
      CHECK (status IN ('active', 'disputed', 'revoked')),
    CONSTRAINT boarding_recipient_authorizations_dispute_check
      CHECK ((status = 'disputed') = (disputed_at IS NOT NULL AND disputed_by IS NOT NULL))
  );
`;

const open = [];
after(async () => {
  await Promise.all(open.map((pg) => pg.close()));
});

async function db() {
  const pg = new PGlite();
  open.push(pg);
  await pg.exec(schema);
  await pg.exec(await readFile(migrationPath, 'utf8'));
  return pg;
}

function insertWithStatus(pg, status, disputed = false) {
  return pg.query(
    `INSERT INTO public.boarding_recipient_authorizations
       (tenant_id, organization_id, student_id, recipient_name,
        recipient_relationship, intent_id, intent_digest, authorized_by,
        status, disputed_by, disputed_at)
     VALUES ($1, $2, $3, 'Recipient', 'Aunt', gen_random_uuid(), $4, $5,
             $6, $7, $8)`,
    [
      T,
      ORG,
      S,
      'c'.repeat(64),
      ACTOR,
      status,
      disputed ? ACTOR : null,
      disputed ? new Date('2026-11-10T12:00:00Z') : null,
    ],
  );
}

test('BP-BOARDING-HANDOVER-001: an active recipient authorization is accepted', async () => {
  const pg = await db();
  await insertWithStatus(pg, 'active');
});

test('BP-BOARDING-HANDOVER-001: a disputed recipient authorization needs its dispute fields', async () => {
  const pg = await db();
  await insertWithStatus(pg, 'disputed', true);
  await assert.rejects(insertWithStatus(pg, 'disputed', false));
});

test('BP-BOARDING-HANDOVER-001: the unreachable revoked status is refused', async () => {
  const pg = await db();
  await assert.rejects(insertWithStatus(pg, 'revoked'));
});
