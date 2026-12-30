import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { matches, type Row } from './in-memory-where';
import { TERTIARY_MEMORY_UNIQUES } from './tertiary-memory-uniques';

/**
 * Test support: an in-memory Prisma for the tertiary tables. It evaluates the
 * WHERE the code actually sends (a dropped tenant or school predicate lets a
 * foreign row through), refuses duplicates exactly like the migration's unique
 * constraints and partial unique indexes (P2002), and undoes a failed
 * transaction's own writes. The unique list lives in
 * tertiary-memory-uniques.ts and mirrors the migration.
 */

export interface MemoryAuditCall {
  params: Record<string, unknown>;
  opts: Record<string, unknown> | undefined;
}

type Args = Record<string, unknown>;
type OrderBy = Record<string, 'asc' | 'desc'>;

function uniqueError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

function sortRows(
  rows: Row[],
  orderBy: OrderBy | OrderBy[] | undefined,
): Row[] {
  const keys = (
    Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : []
  ).flatMap((o) => Object.entries(o));
  if (keys.length === 0) return rows;
  return [...rows].sort((a, b) => {
    for (const [key, dir] of keys) {
      const av = a[key] as number | string | Date;
      const bv = b[key] as number | string | Date;
      if (av === bv) continue;
      const cmp = av < bv ? -1 : 1;
      return dir === 'desc' ? -cmp : cmp;
    }
    return 0;
  });
}

export class TertiaryMemoryDb {
  readonly tables = new Map<string, Row[]>();
  readonly auditCalls: MemoryAuditCall[] = [];

  rows(table: string): Row[] {
    if (!this.tables.has(table)) this.tables.set(table, []);
    return this.tables.get(table) as Row[];
  }

  seed(table: string, row: Row): Row {
    const full = { id: randomUUID(), created_at: new Date(), ...row };
    this.rows(table).push(full);
    return full;
  }

  private checkUnique(table: string, candidate: Row, ignore?: Row): void {
    for (const unique of TERTIARY_MEMORY_UNIQUES[table] ?? []) {
      if (unique.when && candidate[unique.when.col] !== unique.when.value)
        continue;
      const clash = this.rows(table).some(
        (row) =>
          row !== ignore &&
          (!unique.when || row[unique.when.col] === unique.when.value) &&
          unique.cols.every((c) => row[c] === candidate[c]),
      );
      if (clash) throw uniqueError();
    }
  }

  delegate(table: string, log: Array<() => void> | null = null) {
    const find = (where: Row | undefined) =>
      this.rows(table).filter((r) => matches(r, where ?? {}));
    return {
      findFirst: (args: Args = {}) => {
        const rows = sortRows(find(args.where as Row), args.orderBy as OrderBy);
        return Promise.resolve(rows[0] ? { ...rows[0] } : null);
      },
      findUnique: (args: Args) => {
        const row = find(args.where as Row)[0];
        return Promise.resolve(row ? { ...row } : null);
      },
      findMany: (args: Args = {}) => {
        let rows = sortRows(find(args.where as Row), args.orderBy as OrderBy);
        const cursor = args.cursor as { id: string } | undefined;
        if (cursor)
          rows = rows.slice(rows.findIndex((r) => r.id === cursor.id));
        rows = rows.slice(Number(args.skip ?? 0));
        return Promise.resolve(
          args.take === undefined ? rows : rows.slice(0, Number(args.take)),
        );
      },
      count: (args: Args = {}) =>
        Promise.resolve(find(args.where as Row).length),
      // A unique clash thrown inside an executor rejects, as it did when
      // these were async.
      create: (args: Args) =>
        new Promise<Row>((resolve) => {
          const data = args.data as Row;
          const row: Row = {
            id: randomUUID(),
            created_at: new Date(),
            ...data,
          };
          this.checkUnique(table, row);
          this.rows(table).push(row);
          log?.push(() => {
            const list = this.rows(table);
            const at = list.indexOf(row);
            if (at >= 0) list.splice(at, 1);
          });
          resolve({ ...row });
        }),
      createMany: (args: Args) =>
        new Promise<{ count: number }>((resolve) => {
          const created: Row[] = [];
          for (const data of args.data as Row[]) {
            const row: Row = {
              id: randomUUID(),
              created_at: new Date(),
              ...data,
            };
            this.checkUnique(table, row);
            this.rows(table).push(row);
            created.push(row);
            log?.push(() => {
              const list = this.rows(table);
              const at = list.indexOf(row);
              if (at >= 0) list.splice(at, 1);
            });
          }
          resolve({ count: created.length });
        }),
      update: (args: Args) =>
        new Promise<Row>((resolve) => {
          const row = find(args.where as Row)[0];
          if (!row) throw new Error('Record to update not found');
          resolve({ ...this.apply(table, row, args.data as Row, log) });
        }),
      updateMany: (args: Args) =>
        new Promise<{ count: number }>((resolve) => {
          const found = find(args.where as Row);
          for (const row of found)
            this.apply(table, row, args.data as Row, log);
          resolve({ count: found.length });
        }),
    };
  }

  private apply(
    table: string,
    row: Row,
    data: Row,
    log: Array<() => void> | null,
  ): Row {
    const next: Row = { ...row };
    const undo: Array<() => void> = [];
    for (const [key, value] of Object.entries(data)) {
      const inc = (value as { increment?: number } | null)?.increment;
      const previous = row[key];
      next[key] = typeof inc === 'number' ? Number(previous) + inc : value;
      // Undo is per column and relative for increments, so a concurrent
      // transaction's own increment survives this one rolling back.
      undo.push(
        typeof inc === 'number'
          ? () => {
              row[key] = Number(row[key]) - inc;
            }
          : () => {
              row[key] = previous;
            },
      );
    }
    this.checkUnique(table, next, row);
    Object.assign(row, next);
    log?.push(() => undo.reverse().forEach((fn) => fn()));
    return row;
  }

  /** A client whose writes are recorded in `log` so a failed transaction can undo them. */
  private client(log: Array<() => void> | null): object {
    const client: object = new Proxy(
      {},
      {
        get: (_target, name: string) =>
          name === '$transaction'
            ? async (cb: (t: unknown) => unknown) => this.transaction(cb)
            : this.delegate(name, log),
      },
    );
    return client;
  }

  prisma(): PrismaService {
    return this.client(null) as never;
  }

  /** Each transaction has its own undo log, so concurrent transactions never undo each other. */
  private async transaction(cb: (t: unknown) => unknown) {
    const log: Array<() => void> = [];
    try {
      return await cb(this.client(log));
    } catch (error) {
      for (const undo of log.reverse()) undo();
      throw error;
    }
  }

  /** Audit double: records every call; `failClosed`/`tx` writes are kept apart. */
  audit() {
    return {
      logAwait: (
        params: Record<string, unknown>,
        opts?: Record<string, unknown>,
      ) => {
        this.auditCalls.push({ params, opts });

        return Promise.resolve();
      },
    };
  }
}
