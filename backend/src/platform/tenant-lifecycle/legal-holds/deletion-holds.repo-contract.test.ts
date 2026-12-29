/**
 * Database half of AC1-AC3: the adapter's query runs through the real Prisma
 * client against an in-process PostgreSQL holding every committed migration.
 * It reads supabase/ outside backend/, so it is a *.repo-contract.test.ts and
 * runs on the host (gate [84], jest.repo-contract.config.js).
 */
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { Logger } from '@nestjs/common';
import {
  startReleaseAuthorityDb,
  type ReleaseAuthorityDb,
} from '../../../release-authority/testing/release-authority-pglite.fixtures';
import { PrivacyRegisterLegalHolds } from './privacy-register-legal-holds';

jest.setTimeout(180_000);
const saved = { ...process.env };
const root = resolve(__dirname, '../../../../..');

let db: ReleaseAuthorityDb;
let holds: PrivacyRegisterLegalHolds;

beforeAll(async () => {
  process.env.MIGRATIONS_DIR = resolve(root, 'supabase/migrations');
  process.env.PGLITE_REPLAY_MODULE = resolve(
    root,
    'scripts/lib/pglite-whole-chain-replay.mjs',
  );
  db = await startReleaseAuthorityDb('boot-sign-in');
  holds = new PrivacyRegisterLegalHolds(db.prisma);
});
afterAll(async () => {
  await db.stop();
  process.env = { ...saved };
});

async function school(): Promise<{ tenant: string; organization: string }> {
  const tenant = randomUUID();
  const organization = randomUUID();
  await db.prisma.tenants.create({
    data: {
      id: tenant,
      name: 'Synthetic',
      type: 'school',
      slug: `t-${tenant}`,
      country_code: 'KE',
    },
  });
  await db.prisma.organizations.create({
    data: {
      id: organization,
      tenant_id: tenant,
      // A group root: a school leaf would also need its paired school profile,
      // and the hold query does not depend on the organization type.
      name: 'Synthetic root',
      type: 'group',
    },
  });
  return { tenant, organization };
}

async function place(
  at: { tenant: string; organization: string },
  over: { expires_at?: Date; released_at?: Date; created_at?: Date } = {},
): Promise<string> {
  const row = await db.prisma.privacy_legal_holds.create({
    data: {
      tenant_id: at.tenant,
      organization_id: at.organization,
      subject_ref: randomUUID(),
      ground: 'synthetic ground',
      authority: 'synthetic authority',
      created_by: randomUUID(),
      ...over,
    },
    select: { id: true },
  });
  return row.id;
}

const PAST = new Date('2020-01-01T00:00:00Z');
const FUTURE = new Date('2099-01-01T00:00:00Z');
const inForce = (id: string) => ({
  status: 'known',
  holds: [{ hold_ref: id, data_class: '*', store: '*' }],
});
const NONE = { status: 'known', holds: [] };

it('BP-TENANT-DELETE-001 FR-019 AC1 (database): a hold with no expiry or a future expiry is in force, the oldest cited', async () => {
  const open = await school();
  const oldest = await place(open, { created_at: PAST });
  await place(open);
  await expect(holds.activeHolds(open.tenant)).resolves.toEqual(
    inForce(oldest),
  );

  const dated = await school();
  const id = await place(dated, { expires_at: FUTURE });
  await expect(holds.activeHolds(dated.tenant)).resolves.toEqual(inForce(id));
});

it('BP-TENANT-DELETE-001 FR-019 AC2 (database): released, expired and other-tenant holds hold nothing', async () => {
  const released = await school();
  await place(released, { released_at: PAST });
  const expired = await school();
  await place(expired, { expires_at: PAST });
  const bystander = await school();
  const neighbour = await school();
  await place(neighbour);

  for (const { tenant } of [released, expired, bystander])
    await expect(holds.activeHolds(tenant)).resolves.toEqual(NONE);
});

it('BP-TENANT-DELETE-001 FR-019 AC3 (database): a query the database refuses answers unknown', async () => {
  const warn = jest
    .spyOn(Logger.prototype, 'warn')
    .mockImplementation(() => undefined);
  await expect(holds.activeHolds('not-a-uuid')).resolves.toEqual({
    status: 'unknown',
  });
  expect(warn).toHaveBeenCalledTimes(1);
  warn.mockRestore();
});
