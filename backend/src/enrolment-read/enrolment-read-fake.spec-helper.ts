/** TEST support: a recording in-memory membership store for one school. */
import { PrismaService } from '../prisma/prisma.service';

/**
 * A client double: the never-connected PrismaService with every member replaced
 * by the given doubles (an absent one reads as undefined). A member name the
 * client does not have fails the type check; method shapes and rows do not.
 */
export function prismaDouble<M extends object>(
  members: M & Record<Exclude<keyof M, keyof PrismaService>, never>,
): PrismaService {
  process.env.DATABASE_URL ??= 'postgresql://double@127.0.0.1:1/double';
  return new Proxy(new PrismaService(), {
    get: (_client, key): unknown => Reflect.get(members, key),
  });
}

export const SCHOOL = { tenantId: 't1', organizationId: 'o1' };
export const DAY = (iso: string) => new Date(`${iso}T00:00:00Z`);

export interface FakeMembership {
  id: string;
  learner: string;
  cohort: string;
  from?: string;
  endedOn?: string;
}

export interface FakeStore {
  memberships: FakeMembership[];
  /** cohort -> section id; a cohort absent here has no published link. */
  links: Record<string, string>;
  /** learners that are not live pupils of the school. */
  gone?: string[];
  legacy?: {
    id: string;
    student_id: string;
    academic_year_id: string;
    class_section_id: string;
    grade_level_id: string;
  }[];
}

export function fakeDb(store: FakeStore) {
  const delegate = <T>(rows: (args: { where: object }) => T[]) => ({
    findMany: jest.fn((args: { where: object }) => Promise.resolve(rows(args))),
  });
  return {
    enrolment_memberships: delegate(() =>
      store.memberships.map((m) => ({
        id: m.id,
        learner_id: m.learner,
        cohort_version_id: m.cohort,
        calendar_version_id: 'cal',
        effective_from: DAY(m.from ?? '2026-01-05'),
      })),
    ),
    enrolment_membership_ends: delegate(() =>
      store.memberships.flatMap((m) =>
        m.endedOn
          ? [
              {
                id: `end-${m.id}`,
                membership_id: m.id,
                ended_on: DAY(m.endedOn),
              },
            ]
          : [],
      ),
    ),
    academic_calendar_versions: delegate(() => [
      { id: 'cal', academic_year_id: 'y1' },
    ]),
    cohort_section_link_versions: delegate(() =>
      Object.entries(store.links).map(([cohort, section]) => ({
        cohort_version_id: cohort,
        class_section_id: section,
      })),
    ),
    class_sections: delegate(() =>
      Object.values(store.links).map((id) => ({
        id,
        name: `name-${id}`,
        classes: { id: 'class-1', name: 'Grade 4', grade_level_id: 'g4' },
      })),
    ),
    students: delegate(() =>
      store.memberships
        .map((m) => m.learner)
        .filter((l) => !(store.gone ?? []).includes(l))
        .map((id) => ({ id })),
    ),
    student_enrollments: delegate(() => store.legacy ?? []),
  };
}
