/**
 * Feature 31 FR-003 (BM-156, PROVISIONAL): the current term is the one set
 * current by hand, otherwise the term containing the school's today, otherwise
 * none. A published term is never set current, so a school whose only terms
 * were written by its calendar is served by date. The readers run over the
 * replayed chain.
 */
import {
  signUpSchool,
  startWholeChain,
} from '../common/testing/whole-chain-school.spec-helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { PrincipalGradeReleaseService } from '../principal/principal-grade-release.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { findTeacherCurrentTerm } from '../teacher/teacher-current-term.helper';
import { currentTimetablePeriod } from '../timetable/timetable-version-view.helper';

jest.setTimeout(240_000);

let db: ReleaseAuthorityDb;
let prisma: PrismaService;

beforeAll(async () => {
  db = await startWholeChain();
  prisma = db.prisma;
});
afterAll(async () => {
  await db?.stop();
});

/** A signed-up school and a way to add terms around its own today. */
async function school() {
  const own = await signUpSchool(prisma);
  const today = await resolveTenantLocalDate(prisma, own.tenant);
  const day = (offset: number) =>
    new Date(Date.parse(`${today}T00:00:00.000Z`) + offset * 86_400_000);
  const year = await prisma.academic_years.create({
    data: {
      tenant_id: own.tenant,
      name: 'Year',
      start_date: day(-200),
      end_date: day(200),
      status: 'active',
    },
  });
  let number = 0;
  const term = async (
    from: number,
    to: number,
    extra: { derived?: boolean; current?: boolean; retired?: boolean },
  ) => {
    number += 1;
    const row = await prisma.terms.create({
      data: {
        tenant_id: own.tenant,
        academic_year_id: year.id,
        name: `T${number}`,
        number,
        start_date: day(from),
        end_date: day(to),
        is_current: extra.current ?? false,
        source_calendar_organization_id: extra.derived ? own.school : null,
        retired_at: extra.retired ? new Date() : null,
      },
    });
    return row.id;
  };
  const scope = {
    tenantId: own.tenant,
    actorId: own.person,
    tenantWide: true,
    organizationIds: [own.school],
    schoolIds: [own.school],
  };
  /** What each reader answers: the term it calls current. */
  const readers = async () => ({
    teacher: (await findTeacherCurrentTerm(prisma, own.tenant))?.id ?? null,
    timetable: await currentTimetablePeriod(prisma, own.tenant),
    principal:
      (
        await new PrincipalGradeReleaseService(prisma).currentTerm(
          own.person,
          scope,
        )
      )?.id ?? null,
  });
  return { term, readers };
}

const all = (id: string | null) => ({
  teacher: id,
  timetable: id,
  principal: id,
});

it('serves a school with only published terms by today', async () => {
  const { term, readers } = await school();
  await term(-100, -50, { derived: true });
  // Both ends of a term belong to it.
  const running = await term(0, 30, { derived: true });
  await term(60, 90, { derived: true });
  expect(await readers()).toEqual(all(running));
});

it('names no term, and no other term instead, between terms', async () => {
  const { term, readers } = await school();
  await term(-100, -1, { derived: true });
  await term(1, 90, { derived: true });
  expect(await readers()).toEqual(all(null));
});

it('takes the term set current by hand before the dated one', async () => {
  const { term, readers } = await school();
  await term(-10, 10, { derived: true });
  const set = await term(-100, -50, { current: true });
  expect(await readers()).toEqual(all(set));
});

// BM-230: a term a later version dropped is history, whatever its dates say.
it('never names a retired term current', async () => {
  const { term, readers } = await school();
  await term(-10, 10, { derived: true, retired: true });
  expect(await readers()).toEqual(all(null));
  const running = await term(-20, 20, { derived: true });
  expect(await readers()).toEqual(all(running));
});
