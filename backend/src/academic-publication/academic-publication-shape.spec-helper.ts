import { readFileSync } from 'fs';
import { join } from 'path';
import type { PrismaService } from '../prisma/prisma.service';
import {
  FakeAcademicDb,
  allowAssignment,
  seedSchool,
} from './academic-publication.spec-helper';

type Row = Record<string, unknown>;

/** Nullable scalar columns of one model, read from backend/prisma/schema.prisma. */
export function nullableColumns(model: string): string[] {
  const schema = readFileSync(
    join(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );
  const block = new RegExp(`^model ${model} \\{([\\s\\S]*?)^\\}`, 'm').exec(
    schema,
  );
  if (!block) throw new Error(`model ${model} is not in schema.prisma`);
  return block[1]
    .split('\n')
    .map((line) => /^\s+(\w+)\s+\w+\?/.exec(line)?.[1])
    .filter((column): column is string => column !== undefined);
}

/**
 * The feature-01 in-memory Prisma, but a created row of `models` carries every
 * nullable column the real client returns (`null` when the insert omits it),
 * so a response-shape spec (INV-CONTRACT-023) judges the columns production
 * sends rather than the keys the fake happened to receive.
 */
function columnComplete(db: FakeAcademicDb, models: string[]): PrismaService {
  const nulls = new Map(models.map((model) => [model, nullableColumns(model)]));
  const wrapped = new Proxy(db, {
    get(target, name, receiver) {
      const member: unknown = Reflect.get(target, name, receiver);
      const columns = typeof name === 'string' ? nulls.get(name) : undefined;
      if (!columns) return member;
      const table = member as { create: (args: unknown) => Promise<Row> };
      return new Proxy(table, {
        get(inner, key) {
          if (key !== 'create') return Reflect.get(inner, key) as unknown;
          return async (args: unknown) => {
            const row = await inner.create(args);
            for (const column of columns)
              if (!(column in row)) row[column] = null;
            return row;
          };
        },
      });
    },
  });
  return wrapped.asPrisma();
}

/** One seeded school (two-learner roster) whose appeals carry every nullable column. */
export function shapeSchool(policy: Row = {}): {
  db: FakeAcademicDb;
  prisma: PrismaService;
} {
  const db = new FakeAcademicDb();
  seedSchool(db, policy);
  allowAssignment();
  return { db, prisma: columnComplete(db, ['grade_appeals']) };
}
