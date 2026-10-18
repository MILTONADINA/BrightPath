import { BadRequestException } from '@nestjs/common';
import {
  findStudentImmunizations,
  findUpcomingImmunizations,
  immunizationResponse,
} from './immunizations-read.helper';

const TENANT = 'tenant-read-helper';
const STUDENT = 'student-read-helper';
const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

/** Cursors are opaque base64url JSON — build them the way the helper emits them. */
const encodeCursor = (payload: unknown) =>
  Buffer.from(JSON.stringify(payload)).toString('base64url');

const decodeCursor = (cursor: string) =>
  JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));

const dueRow = (over: Record<string, unknown> = {}) => ({
  id: '00000000-0000-0000-0000-000000000001',
  student_id: STUDENT,
  vaccine_name: 'MMR-W011',
  next_dose_date: new Date('2026-07-04T00:00:00.000Z'),
  total: 1n,
  ...over,
});

describe('immunizations-read.helper', () => {
  let prisma: any;

  beforeEach(() => {
    prisma = {
      immunization_records: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
  });

  afterEach(() => jest.clearAllMocks());

  describe('immunizationResponse', () => {
    it('serialises the @db.Date columns to YYYY-MM-DD, keeps timestamps ISO, and passes nulls through', () => {
      const res = immunizationResponse({
        id: 'im-tagged-1',
        tenant_id: TENANT,
        student_id: STUDENT,
        vaccine_name: 'BCG-W011',
        administration_date: new Date('2026-06-04T00:00:00.000Z'),
        next_dose_date: null,
        created_at: new Date('2026-06-04T10:00:00.000Z'),
        updated_at: null,
      } as never);

      expect(res.administration_date).toBe('2026-06-04');
      expect(res.next_dose_date).toBeNull();
      expect(res.created_at).toBe('2026-06-04T10:00:00.000Z');
      expect(res.updated_at).toBeNull();
      // Non-date columns must survive the reshape untouched.
      expect(res.vaccine_name).toBe('BCG-W011');
      expect(res.tenant_id).toBe(TENANT);
    });
  });

  describe('findStudentImmunizations', () => {
    it('scopes BOTH the count and the page to the tenant and the student (Prisma bypasses RLS)', async () => {
      prisma.immunization_records.count.mockResolvedValue(1);
      prisma.immunization_records.findMany.mockResolvedValue([
        {
          id: 'im-tagged-1',
          tenant_id: TENANT,
          student_id: STUDENT,
          vaccine_name: 'MMR-W011',
          administration_date: new Date('2026-06-04T00:00:00.000Z'),
          next_dose_date: new Date('2026-07-04T00:00:00.000Z'),
          created_at: new Date('2026-06-04T10:00:00.000Z'),
          updated_at: new Date('2026-06-04T10:00:00.000Z'),
        },
      ]);

      const res = await findStudentImmunizations(prisma, TENANT, STUDENT);

      const scope = { tenant_id: TENANT, student_id: STUDENT };
      expect(prisma.immunization_records.count).toHaveBeenCalledWith({
        where: scope,
      });
      expect(
        prisma.immunization_records.findMany.mock.calls[0][0].where,
      ).toEqual(scope);
      expect(res.success).toBe(true);
      expect(res.data).toEqual([
        expect.objectContaining({
          id: 'im-tagged-1',
          administration_date: '2026-06-04',
          next_dose_date: '2026-07-04',
        }),
      ]);
      expect(res.meta).toMatchObject({ total: 1, limit: 100, hasMore: false });
      expect(res.meta.nextCursor).toBeNull();
    });

    it.each([
      ['zero', 0],
      ['over the 100 cap', 101],
      ['fractional', 1.5],
      ['negative', -1],
    ])(
      'rejects a %s limit with 400 and never reaches the database',
      async (_label, limit) => {
        await expect(
          findStudentImmunizations(prisma, TENANT, STUDENT, limit),
        ).rejects.toBeInstanceOf(BadRequestException);
        await expect(
          findStudentImmunizations(prisma, TENANT, STUDENT, limit),
        ).rejects.toThrow('limit must be an integer from 1 to 100');
        expect(prisma.immunization_records.count).not.toHaveBeenCalled();
        expect(prisma.immunization_records.findMany).not.toHaveBeenCalled();
      },
    );

    it('continues at the first unseen row (skip 0) so a v3 cursor cannot drop a record', async () => {
      prisma.immunization_records.count.mockResolvedValue(2);
      const after = encodeCursor({
        version: 3,
        id: 'im-tagged-first-unseen',
        position: 'at',
      });

      await findStudentImmunizations(prisma, TENANT, STUDENT, 1, after);

      expect(prisma.immunization_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor: { id: 'im-tagged-first-unseen' },
          skip: 0,
          take: 2,
        }),
      );
    });
  });

  describe('findUpcomingImmunizations', () => {
    const start = new Date('2026-07-01T00:00:00.000Z');
    const end = new Date('2026-07-31T00:00:00.000Z');

    it('binds the tenant, the window and the take+1 limit into the raw query', async () => {
      prisma.$queryRaw.mockResolvedValue([dueRow()]);

      const res = await findUpcomingImmunizations(
        prisma,
        TENANT,
        start,
        end,
        50,
        undefined,
        TENANT_WIDE,
      );

      const query = prisma.$queryRaw.mock.calls[0][0];
      expect(query.values[0]).toBe(TENANT);
      expect(query.values[1]).toBe(start);
      expect(query.values[2]).toBe(end);
      expect(query.values.at(-1)).toBe(51);
      expect(query.strings.join('')).toContain('r.tenant_id =');
      expect(res.data).toEqual([
        {
          student_id: STUDENT,
          vaccine_name: 'MMR-W011',
          next_dose_date: '2026-07-04',
        },
      ]);
      expect(res.meta).toMatchObject({
        total: 1,
        limit: 50,
        hasMore: false,
        nextCursor: null,
      });
    });

    it('rejects an out-of-range limit with 400 before running the raw query', async () => {
      await expect(
        findUpcomingImmunizations(
          prisma,
          TENANT,
          start,
          end,
          0,
          undefined,
          TENANT_WIDE,
        ),
      ).rejects.toThrow('limit must be an integer from 1 to 100');
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('reports a genuine empty due list as total 0 with no continuation', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      const res = await findUpcomingImmunizations(
        prisma,
        TENANT,
        start,
        end,
        10,
        undefined,
        TENANT_WIDE,
      );

      expect(res.data).toEqual([]);
      expect(res.meta).toEqual({
        total: 0,
        limit: 10,
        hasMore: false,
        nextCursor: null,
      });
    });

    it('emits a date-only cursor when raw pg returns next_dose_date as text', async () => {
      // $queryRaw hands @db.Date back as a string on some pg/driver paths; the
      // cursor and the payload must both truncate it to the calendar day.
      prisma.$queryRaw.mockResolvedValue([
        dueRow({
          id: '00000000-0000-0000-0000-000000000001',
          next_dose_date: '2026-07-04 00:00:00+00',
          total: 3n,
        }),
        dueRow({ id: '00000000-0000-0000-0000-000000000002', total: 3n }),
        dueRow({
          id: '00000000-0000-0000-0000-000000000003',
          next_dose_date: '2026-07-05 00:00:00+00',
          total: 3n,
        }),
      ]);

      const res = await findUpcomingImmunizations(
        prisma,
        TENANT,
        start,
        end,
        2,
        undefined,
        TENANT_WIDE,
      );

      expect(res.data.map((r) => r.next_dose_date)).toEqual([
        '2026-07-04',
        '2026-07-04',
      ]);
      expect(res.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
      // The cursor points at the FIRST UNSEEN row, not the last returned one.
      expect(decodeCursor(res.meta.nextCursor as string)).toEqual({
        version: 1,
        date: '2026-07-05',
        id: '00000000-0000-0000-0000-000000000003',
      });
    });

    it('applies the decoded cursor as a keyset predicate so page 2 cannot re-emit page 1', async () => {
      prisma.$queryRaw.mockResolvedValue([]);
      const after = encodeCursor({
        version: 1,
        date: '2026-07-05',
        id: '00000000-0000-0000-0000-000000000003',
      });

      await findUpcomingImmunizations(
        prisma,
        TENANT,
        start,
        end,
        10,
        after,
        TENANT_WIDE,
      );

      const query = prisma.$queryRaw.mock.calls[0][0];
      const sql = query.strings.join('');
      expect(sql).toContain('due.next_dose_date >');
      expect(sql).toContain('due.id >=');
      // tenant first, window next, then the cursor date twice + the cursor id.
      expect(query.values[0]).toBe(TENANT);
      expect((query.values[3] as Date).toISOString()).toBe(
        '2026-07-05T00:00:00.000Z',
      );
      expect((query.values[4] as Date).toISOString()).toBe(
        '2026-07-05T00:00:00.000Z',
      );
      expect(query.values[5]).toBe('00000000-0000-0000-0000-000000000003');
    });

    it('omits the keyset predicate entirely on the first page', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await findUpcomingImmunizations(
        prisma,
        TENANT,
        start,
        end,
        10,
        undefined,
        TENANT_WIDE,
      );

      const sql = prisma.$queryRaw.mock.calls[0][0].strings.join('');
      expect(sql).not.toContain('due.id >=');
    });

    it.each([
      ['non-JSON garbage', 'not-a-cursor-!!'],
      [
        'a foreign cursor version',
        encodeCursor({ version: 2, date: '2026-07-04', id: 'x' }),
      ],
      [
        'a loosely formatted date',
        encodeCursor({ version: 1, date: '2026-7-4', id: 'x' }),
      ],
      [
        'a well-formed but impossible date',
        encodeCursor({ version: 1, date: '2026-13-45', id: 'x' }),
      ],
      ['an empty id', encodeCursor({ version: 1, date: '2026-07-04', id: '' })],
      ['a missing id', encodeCursor({ version: 1, date: '2026-07-04' })],
      [
        'a non-string id',
        encodeCursor({ version: 1, date: '2026-07-04', id: 7 }),
      ],
      ['a missing date', encodeCursor({ version: 1, id: 'x' })],
      ['a JSON null', encodeCursor(null)],
      ['a JSON number', encodeCursor(42)],
      ['an oversized cursor', 'a'.repeat(2049)],
    ])('rejects %s with 400 and runs no query', async (_label, after) => {
      await expect(
        findUpcomingImmunizations(
          prisma,
          TENANT,
          start,
          end,
          10,
          after,
          TENANT_WIDE,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        findUpcomingImmunizations(
          prisma,
          TENANT,
          start,
          end,
          10,
          after,
          TENANT_WIDE,
        ),
      ).rejects.toThrow('Invalid pagination cursor');
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });
  });
});
