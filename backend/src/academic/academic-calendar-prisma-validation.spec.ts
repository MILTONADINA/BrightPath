import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { AcademicYearsService } from './academic-years.service';
import {
  createTermSafely,
  updateTermSafely,
} from './academic-term-write.helper';

/*
 * INV-TIME-008 / draft #892 (be2d0746f): academic_years and terms keep their
 * bounds in `DateTime @db.Date` columns (backend/prisma/schema.prisma). The
 * generated Prisma 7 client refuses a date-only string for a DateTime field
 * (PrismaClientValidationError, "Expected ISO-8601 DateTime") before it opens a
 * connection, so the write value handed to Prisma must be a Date.
 *
 * Oracle: the REAL generated client, pointed at a closed loopback port. A value
 * the client accepts gets past validation and fails only on connecting; a value
 * it refuses never gets that far. No database is reached.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const YEAR = '22222222-2222-4222-8222-222222222222';

function offlineClient(): PrismaClient {
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: 'postgresql://proof@127.0.0.1:1/no_database',
      connectionTimeoutMillis: 2000,
    }),
  });
}

async function refusal(write: () => Promise<unknown>): Promise<unknown> {
  return write().then(
    () => {
      throw new Error('expected the closed port to refuse the write');
    },
    (error: unknown) => error,
  );
}

async function yearCreateData(): Promise<Record<string, unknown>> {
  const create = jest.fn().mockResolvedValue({ id: YEAR });
  const service = new AcademicYearsService({
    academic_years: { create },
  } as never);
  await service.create({
    tenant_id: TENANT,
    name: '2026',
    start_date: '2026-09-01T00:30:00+02:00',
    end_date: '2026-12-01',
    status: 'active',
  } as never);
  return create.mock.calls[0][0].data as Record<string, unknown>;
}

async function termCreateData(): Promise<Record<string, unknown>> {
  const create = jest.fn().mockResolvedValue({ id: 't-1' });
  const tx: Record<string, unknown> = {
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({
        id: YEAR,
        tenant_id: TENANT,
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
      }),
    },
    terms: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create,
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: YEAR }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  tx.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(tx));
  await createTermSafely(
    tx as never,
    {
      tenant_id: TENANT,
      academic_year_id: YEAR,
      name: 'Term 1',
      number: 1,
      start_date: '2026-10-01T00:30:00+02:00',
      end_date: '2026-12-01',
    } as never,
  );
  return create.mock.calls[0][0].data as Record<string, unknown>;
}

async function termUpdateData(): Promise<Record<string, unknown>> {
  const update = jest.fn().mockResolvedValue({ id: 't-1' });
  const term = {
    id: 't-1',
    tenant_id: TENANT,
    academic_year_id: YEAR,
    start_date: new Date('2026-02-01T00:00:00.000Z'),
    end_date: new Date('2026-04-01T00:00:00.000Z'),
  };
  const tx: Record<string, unknown> = {
    academic_years: {
      findFirst: jest.fn().mockResolvedValue({
        id: YEAR,
        tenant_id: TENANT,
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
      }),
    },
    terms: {
      // snapshot, then the locked re-read; the overlap probe finds nothing.
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({ academic_year_id: YEAR })
        .mockResolvedValueOnce(term)
        .mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      update,
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: YEAR }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  tx.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(tx));
  await updateTermSafely(tx as never, 't-1', TENANT, {
    start_date: '2026-03-01T00:30:00+02:00',
    end_date: '2026-04-30',
  } as never);
  return update.mock.calls[0][0].data as Record<string, unknown>;
}

describe('academic year and term bounds pass the real Prisma client validation (INV-TIME-008)', () => {
  const client = offlineClient();
  afterAll(() => client.$disconnect());

  it('the oracle tells the two apart: a date-only string is refused before any connection', async () => {
    const error = await refusal(() =>
      client.academic_years.create({
        data: {
          tenant_id: TENANT,
          name: 'oracle',
          start_date: '2026-09-01',
          end_date: '2026-12-01',
          status: 'active',
        },
      }),
    );
    expect(error).toBeInstanceOf(Prisma.PrismaClientValidationError);
    expect(String((error as Error).message)).toContain(
      'Expected ISO-8601 DateTime',
    );
  });

  it('the academic year create the service builds is accepted by the client and keeps the written day', async () => {
    const data = await yearCreateData();
    expect(data.start_date).toEqual(new Date('2026-09-01T00:00:00.000Z'));
    const error = await refusal(() =>
      client.academic_years.create({ data } as never),
    );
    expect(error).not.toBeInstanceOf(Prisma.PrismaClientValidationError);
    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });

  it('the term create the write helper builds is accepted by the client and keeps the written day', async () => {
    const data = await termCreateData();
    expect(data.start_date).toEqual(new Date('2026-10-01T00:00:00.000Z'));
    const error = await refusal(() => client.terms.create({ data } as never));
    expect(error).not.toBeInstanceOf(Prisma.PrismaClientValidationError);
    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });

  it('the term update the write helper builds is accepted by the client and keeps the written day', async () => {
    const data = await termUpdateData();
    expect(data.start_date).toEqual(new Date('2026-03-01T00:00:00.000Z'));
    // Both changed bounds are normalised: a raw date-only end_date would be refused.
    expect(data.end_date).toEqual(new Date('2026-04-30T00:00:00.000Z'));
    const error = await refusal(() =>
      client.terms.update({ where: { id: 't-1' }, data } as never),
    );
    expect(error).not.toBeInstanceOf(Prisma.PrismaClientValidationError);
    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
  });
});
