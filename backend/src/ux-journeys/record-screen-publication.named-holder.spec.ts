/** The menu half: named-holder screens are published to a holder and no one else. */
import { randomUUID } from 'node:crypto';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../auth/role-grants/named-grant-route.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { namedHolderScreens } from './record-screen-publication.helper';

const MINE = 'grades.transcript_request.mine_read';
const REPORTS = 'reports.custom_report.fields_read';

describe('named holder screen publication', () => {
  const world = grantWorld();
  world.named('department.read');
  world.rows('transcript_requests').push({
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    requested_by: PERSON,
  });
  world.rows('staff');
  world.rows('departments');
  const prisma = world.db as unknown as PrismaService;
  const published = (school: string, actor: string) =>
    namedHolderScreens(prisma, TENANT, school, actor);

  it('publishes the entries to the person who holds the fact and the grant', async () => {
    expect(await published(SCHOOL, PERSON)).toEqual([MINE, REPORTS]);
  });

  it('publishes nothing at another school or to another person', async () => {
    expect(await published(SIBLING, PERSON)).toEqual([]);
    expect(await published(SCHOOL, randomUUID())).toEqual([]);
  });
});
