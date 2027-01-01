/**
 * The menu entry of the governed records screen for a person who only
 * publishes: the school's nomination answers the screen's list operation.
 */
import {
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { recordScreensPublishedTo } from '../../ux-journeys/record-screen-publication.helper';
import { CASES, PUBLISHER, school } from './lms-governed-world.spec-helper';

describe.each(CASES)('governed $family menu entry', (of) => {
  it('is answered to the named approver at that school only', async () => {
    const { world, nominate } = school(of);
    nominate();
    const ask = (at: string, person: string) =>
      recordScreensPublishedTo(
        world.db as unknown as PrismaService,
        TENANT,
        at,
        person,
      );
    await expect(ask(SCHOOL, PUBLISHER)).resolves.toEqual([
      'lms.governed.record.list',
    ]);
    await expect(ask(SIBLING, PUBLISHER)).resolves.toEqual([]);
    await expect(ask(SCHOOL, PERSON)).resolves.toEqual([]);
  });
});
