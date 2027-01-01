/**
 * INV-AUTHZ-616: the menu ids are published by the reading the routes use.
 */
import type { PrismaService } from '../prisma/prisma.service';
import type { RoleCapability } from '../auth/role-grants/first-school-role.catalogue';
import { relationshipHeldPublishedTo } from '../ux-journeys/relationship-held-publication.helper';
import { StagingUxOperationGrants } from '../ux-journeys/staging-release-catalogue.adapter';
import {
  OTHER_SCHOOL,
  OTHER_TENANT,
  PERSON,
  SCHOOL,
  TENANT,
  prisma,
  resetWorld,
  current,
} from './own-records.world.spec-helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../identity/learner-relationship-live-set.helper';

const own = () => current.students[0];
const link = () => current.relationships[0];

const saved = { ...process.env };
beforeAll(() => {
  process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
  process.env.NODE_ENV = 'test';
});
afterAll(() => {
  process.env = saved;
});
beforeEach(() => {
  resetWorld();
});

describe('the menu is published by the same reading', () => {
  const LEARNER_ID = 'BP-LEARNER-OWN-FEES-READ-001';
  const GUARDIAN_ID = 'BP-GUARDIAN-CHILD-FEES-READ-001';
  const published = (school: string | null) =>
    relationshipHeldPublishedTo(
      prisma as PrismaService,
      TENANT,
      school,
      PERSON,
    );

  it.each([
    ['both live', () => undefined, [LEARNER_ID, GUARDIAN_ID]],
    [
      'departed learner',
      () => (own().current_status = 'withdrawn'),
      [GUARDIAN_ID],
    ],
    ['ended link', () => (link().state = 'ended'), [LEARNER_ID]],
    ['disputed link', () => (link().state = 'disputed'), [LEARNER_ID]],
  ])('%s', async (_name, change, expected) => {
    change();
    expect(await published(SCHOOL)).toEqual(expected);
  });

  it('publishes nothing at another school or for another tenant', async () => {
    expect(await published(OTHER_SCHOOL)).toEqual([]);
    expect(
      await relationshipHeldPublishedTo(
        prisma as PrismaService,
        OTHER_TENANT,
        null,
        PERSON,
      ),
    ).toEqual([]);
  });

  it('the projection asks only for the own session', async () => {
    const grants = (ownSession: boolean) =>
      new StagingUxOperationGrants(
        prisma as never,
        new Set<RoleCapability>(['BP-STATEMENT-VIEW-001']),
      ).grantedOperations(TENANT, PERSON, 'portal', SCHOOL, ownSession);
    expect([...(await grants(true))]).toEqual(
      expect.arrayContaining([LEARNER_ID, GUARDIAN_ID]),
    );
    expect([...(await grants(false))]).not.toEqual(
      expect.arrayContaining([LEARNER_ID]),
    );
  });
});
