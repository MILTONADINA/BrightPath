/**
 * Feature 60 FR-022: the person who receives a conduct grant or assignment is
 * an active member of that school; ending one stays possible after they leave.
 */
import { Logger } from '@nestjs/common';
import {
  prepare,
  RECIPIENT,
  SCHOOL,
  TENANT,
  uid,
  type Kind,
} from './conduct-authority-db.spec-helper';

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterAll(() => jest.restoreAllMocks());

const SIBLING = uid(30);
const effects = (w: ReturnType<typeof prepare>) =>
  [
    'conduct_authority_events',
    'audit_logs',
    'conduct_purpose_grants',
    'conduct_safety_assignments',
  ].map((table) => structuredClone(w.db.rows(table)));

/** The recipient now belongs only to the sibling school of the same tenant. */
function moveToSibling(w: ReturnType<typeof prepare>) {
  for (const row of w.db.rows('user_roles'))
    if (row.user_id === RECIPIENT) row.organization_id = SIBLING;
}

const RECEIVES: Kind[] = [
  'purpose.issue',
  'purpose.renew',
  'safety.appoint',
  'safety.reinstate',
  'retention.appoint',
  'retention.reinstate',
];
const ENDS: Kind[] = ['purpose.withdraw', 'safety.revoke', 'retention.revoke'];

it.each(RECEIVES)(
  '%s refuses a person who belongs only to a sibling school, writing nothing',
  async (kind) => {
    const w = prepare(kind);
    moveToSibling(w);
    const before = effects(w);
    await expect(w.run()).rejects.toMatchObject({
      status: 404,
      message: 'Principal not found',
    });
    expect(effects(w)).toEqual(before);
  },
);

it.each(RECEIVES)(
  '%s is not satisfied by a membership row of another tenant',
  async (kind) => {
    const w = prepare(kind);
    for (const row of w.db.rows('user_roles'))
      if (row.user_id === RECIPIENT) row.tenant_id = uid(99);
    await expect(w.run()).rejects.toMatchObject({ status: 404 });
  },
);

it.each(RECEIVES)('%s admits a member of the school', async (kind) => {
  const w = prepare(kind);
  expect(w.db.rows('user_roles')).toContainEqual(
    expect.objectContaining({
      user_id: RECIPIENT,
      organization_id: SCHOOL,
      tenant_id: TENANT,
    }),
  );
  await expect(w.run()).resolves.toHaveProperty('version');
});

it.each(ENDS)('%s still ends it after the person has left', async (kind) => {
  const w = prepare(kind);
  moveToSibling(w);
  await expect(w.run()).resolves.toHaveProperty('version');
});
