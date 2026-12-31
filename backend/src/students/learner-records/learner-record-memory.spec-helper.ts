import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { Row } from '../../common/testing/in-memory-where';
import { PrismaService } from '../../prisma/prisma.service';
import type { LearnerWorld } from './learner-record-world.spec-helper';

/**
 * An in-memory Prisma for the learner record tables. It applies the WHERE the
 * code sends and throws on an operator it does not model, and it keeps the
 * unique keys of the migration.
 */
function holds(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'OR') return (cond as Row[]).some((c) => holds(row, c));
    const value = row[key] ?? null;
    if (cond instanceof Date) return (value as Date)?.getTime() === +cond;
    if (cond === null || typeof cond !== 'object') return value === cond;
    return Object.entries(cond).every(([operator, arg]) => {
      const a = value as Date | string | number;
      if (operator === 'in') return Array.isArray(arg) && arg.includes(value);
      if (operator === 'lt') return a < (arg as typeof a);
      if (operator === 'lte') return a <= (arg as typeof a);
      if (operator === 'gt') return a > (arg as typeof a);
      if (operator === 'is')
        return value !== null && holds(value as Row, arg as Row);
      throw new Error(`Unsupported operator ${operator}`);
    });
  });
}

interface Query {
  where?: Row;
  orderBy?: Row | Row[];
  cursor?: { id: string };
  skip?: number;
  take?: number;
}

function table(options: {
  unique?: string[][];
  defaults?: () => Row;
  join?: (row: Row) => Row;
  /** The content tables are keyed by version_id and have no `id` column. */
  noId?: boolean;
}) {
  const rows: Row[] = [];
  const select = (query: Query = {}) => {
    const orders = [query.orderBy ?? []].flat();
    const found = rows
      .map((row) => (options.join ? { ...row, ...options.join(row) } : row))
      .filter((row) => holds(row, query.where))
      .sort((a, b) => {
        for (const order of orders) {
          const [[key, direction]] = Object.entries(order);
          const x = a[key] as string;
          const y = b[key] as string;
          if (x < y) return direction === 'asc' ? -1 : 1;
          if (x > y) return direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    const start = query.cursor
      ? found.findIndex((row) => row.id === query.cursor?.id)
      : 0;
    if (start < 0) return [];
    const from = start + (query.skip ?? 0);
    return found.slice(from, query.take ? from + query.take : undefined);
  };
  return {
    rows,
    findMany: (query?: Query) => Promise.resolve(select(query)),
    findFirst: (query?: Query) => Promise.resolve(select(query)[0] ?? null),
    count: (query?: Query) => Promise.resolve(select(query).length),
    update: ({ where, data }: { where: Row; data: Row }) =>
      Promise.resolve(
        Object.assign(rows.find((row) => holds(row, where)) as Row, data),
      ),
    create: ({ data }: { data: Row }) => {
      const row: Row = {
        ...(options.noId ? {} : { id: randomUUID() }),
        ...options.defaults?.(),
        ...data,
      };
      const clash = options.unique?.some((keys) =>
        rows.some((held) => keys.every((key) => held[key] === row[key])),
      );
      if (clash) {
        return Promise.reject(
          new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        );
      }
      rows.push(row);
      return Promise.resolve(row);
    },
  };
}

export function memoryPrisma(world: LearnerWorld) {
  const byVersion = (rows: Row[], id: unknown) =>
    rows.find((row) => row.version_id === id) ?? null;
  const publications = table({
    unique: [['version_id'], ['tenant_id', 'intent_id']],
  });
  const achievements = table({ noId: true });
  const certificates = table({
    noId: true,
    defaults: () => ({ description: null, certificate_number: null }),
  });
  const memberships = table({ noId: true });
  const tenants = table({});
  tenants.rows.push({ id: world.tenant, timezone: 'Africa/Nairobi' });
  const students = table({});
  for (const [id, organization_id, admission_number] of [
    [world.learner, world.school, 'A-1'],
    [world.siblingLearner, world.siblingSchool, 'B-1'],
  ]) {
    students.rows.push({
      id,
      tenant_id: world.tenant,
      organization_id,
      admission_number,
      first_name: 'Test',
      last_name: 'Learner',
      deleted_at: null,
    });
  }
  const owner = (row: Row) =>
    students.rows.find((student) => student.id === row.student_id) ?? null;
  const roster = table({ defaults: () => ({ status: 'active' }) });
  const delegates = {
    // PrismaService wraps every transaction client around this delegate.
    assessments: table({}),
    students,
    academic_years: table({}),
    terms: table({}),
    audit_logs: table({}),
    learner_record_publications: publications,
    learner_achievement_details: achievements,
    learner_certificate_details: certificates,
    learner_team_membership_details: memberships,
    tenants: { ...tenants, findUnique: tenants.findFirst },
    staff: table({}),
    sports_events: table({}),
    sports_team_members: roster,
    sports_teams: table({
      join: (row) => ({
        sports_team_members: roster.rows
          .filter((member) => member.team_id === row.id)
          .map(({ id, status }) => ({ id, status })),
      }),
    }),
    student_certificates: table({ join: (row) => ({ students: owner(row) }) }),
    learner_record_versions: table({
      unique: [
        ['tenant_id', 'intent_id'],
        ['tenant_id', 'record_id', 'record_version'],
      ],
      defaults: () => ({ drafted_at: new Date(), reason: null }),
      join: (row) => ({
        publication: byVersion(publications.rows, row.id),
        achievement: byVersion(achievements.rows, row.id),
        certificate: byVersion(certificates.rows, row.id),
        membership: byVersion(memberships.rows, row.id),
      }),
    }),
    student_achievements: table({
      defaults: () => ({}),
      join: (row) => ({ students: owner(row) }),
    }),
  };
  const client = {
    ...delegates,
    $transaction: <T>(work: (tx: unknown) => Promise<T>) => work(client),
  };
  return {
    prisma: Object.assign(new PrismaService(), client),
    tables: delegates,
  };
}
