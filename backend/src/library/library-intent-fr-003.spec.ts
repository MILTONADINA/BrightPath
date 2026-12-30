import { ConflictException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { LibraryCopiesService } from './library-copies.service';
import { LibraryTitlesService } from './library-titles.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateLibraryTitleDto,
  UpdateLibraryTitleDto,
} from './dto/library-title.dto';
import {
  RegisterLibraryCopyDto,
  RetireLibraryCopyDto,
} from './dto/library-copy.dto';
import {
  ChangeLibraryLicenceDto,
  RegisterLibraryLicenceDto,
} from './dto/library-licence.dto';

/**
 * FR-003 (BP-GLOBAL-AC-004) / BP-LIBRARY-INTENT-001: every library mutation takes
 * an intent_id. The same intent with the same request replays the resource the
 * first call created and writes nothing again; the same intent with a different
 * request, or on another operation, is refused with 409; an intent held by another
 * school reads as absent (404). The intent row commits with the effect it records.
 */
const TENANT = 'tenant-fr003';
const SCHOOL = 'org-fr003';
const OTHER_SCHOOL = 'org-fr003-other';
const ACTOR = 'user-fr003';

type Row = Record<string, unknown> & { id: string };

function fakeDb() {
  const intents: Row[] = [];
  const titles: Row[] = [];
  const copies: Row[] = [];
  const custody: Row[] = [];
  const audits: Row[] = [];
  let seq = 0;
  const nextId = (prefix: string) => `${prefix}-${++seq}`;
  const matches = (row: Row, where: Record<string, unknown>) =>
    Object.entries(where).every(
      ([key, value]) =>
        value === undefined ||
        (typeof value === 'object' && value !== null && 'in' in value
          ? (value as { in: unknown[] }).in.includes(row[key])
          : row[key] === value),
    );
  const table = (
    rows: Row[],
    make: (data: Record<string, unknown>) => Row,
  ) => ({
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.find((row) => matches(row, where)) ?? null,
    ),
    count: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        rows.filter((row) => matches(row, where)).length,
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      const row = make(data);
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const hit = rows.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return { count: hit.length };
      },
    ),
  });
  const tx = {
    library_intents: {
      ...table(intents, (data) => ({ id: nextId('intent'), ...data })),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const dup = intents.find(
          (row) =>
            row.tenant_id === data.tenant_id &&
            row.intent_id === data.intent_id,
        );
        if (dup) throw Object.assign(new Error('unique'), { code: 'P2002' });
        const row: Row = { id: nextId('intent'), ...data };
        intents.push(row);
        return row;
      }),
    },
    library_titles: table(titles, (data) => ({ id: nextId('title'), ...data })),
    library_copies: table(copies, (data) => ({ id: nextId('copy'), ...data })),
    library_copy_custody: table(custody, (data) => ({
      id: nextId('custody'),
      ...data,
    })),
    library_borrowings: { count: jest.fn(async () => 0) },
    library_books: {},
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        audits.push(data);
        return data;
      }),
    },
  };
  const prisma = {
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'librarian', organization_id: SCHOOL },
        { role: 'librarian', organization_id: OTHER_SCHOOL },
      ]),
    },
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  return { prisma, tx, intents, titles, copies, custody, audits };
}

const titleBody = (overrides: Record<string, unknown> = {}) => ({
  title: 'Atlas of Rivers',
  category: 'reference',
  organization_id: SCHOOL,
  intent_id: 'intent-fr003-title-create',
  ...overrides,
});

describe('FR-003 library mutations are idempotent under intent_id (BP-LIBRARY-INTENT-001)', () => {
  let db: ReturnType<typeof fakeDb>;
  let titles: LibraryTitlesService;
  let copies: LibraryCopiesService;

  beforeEach(() => {
    db = fakeDb();
    const prisma = db.prisma as unknown as PrismaService;
    titles = new LibraryTitlesService(prisma);
    copies = new LibraryCopiesService(prisma);
  });

  it('FR-003 the same intent with the same request replays the title the first call created, once', async () => {
    const first = await titles.createTitle(
      titleBody() as CreateLibraryTitleDto & { organization_id: string },
      TENANT,
      ACTOR,
    );
    const replay = await titles.createTitle(
      titleBody() as CreateLibraryTitleDto & { organization_id: string },
      TENANT,
      ACTOR,
    );

    expect(replay.id).toBe(first.id);
    expect(db.tx.library_titles.create).toHaveBeenCalledTimes(1);
    expect(db.audits).toHaveLength(1);
    expect(db.intents).toHaveLength(1);
  });

  it('feature 23 BP-GLOBAL-AC-004 FR-003 a failed effect records no intent so a retry performs it once, and the retry after success reproduces the same server-issued id', async () => {
    db.tx.library_titles.create.mockRejectedValueOnce(
      new Error('connection lost mid-effect'),
    );

    await expect(
      titles.createTitle(
        titleBody() as CreateLibraryTitleDto & { organization_id: string },
        TENANT,
        ACTOR,
      ),
    ).rejects.toThrow('connection lost mid-effect');
    expect(db.intents).toHaveLength(0);
    expect(db.titles).toHaveLength(0);
    expect(db.audits).toHaveLength(0);

    const retried = await titles.createTitle(
      titleBody() as CreateLibraryTitleDto & { organization_id: string },
      TENANT,
      ACTOR,
    );
    const again = await titles.createTitle(
      titleBody() as CreateLibraryTitleDto & { organization_id: string },
      TENANT,
      ACTOR,
    );

    expect(again.id).toBe(retried.id);
    expect(db.titles).toHaveLength(1);
    expect(db.intents).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        operation: 'title.create',
        intent_id: 'intent-fr003-title-create',
        resource_id: retried.id,
      }),
    ]);
  });

  it('FR-003 the same intent with a different body is refused with 409 and writes nothing', async () => {
    await titles.createTitle(
      titleBody() as CreateLibraryTitleDto & { organization_id: string },
      TENANT,
      ACTOR,
    );

    await expect(
      titles.createTitle(
        titleBody({ title: 'A different book' }) as CreateLibraryTitleDto & {
          organization_id: string;
        },
        TENANT,
        ACTOR,
      ),
    ).rejects.toThrow(ConflictException);
    expect(db.tx.library_titles.create).toHaveBeenCalledTimes(1);
    expect(db.titles).toHaveLength(1);
  });

  it('FR-003 an intent held by another school reads as 404 and confirms nothing', async () => {
    await titles.createTitle(
      titleBody({ organization_id: OTHER_SCHOOL }) as CreateLibraryTitleDto & {
        organization_id: string;
      },
      TENANT,
      ACTOR,
    );

    await expect(
      titles.createTitle(
        titleBody() as CreateLibraryTitleDto & { organization_id: string },
        TENANT,
        ACTOR,
      ),
    ).rejects.toThrow(NotFoundException);
    expect(db.titles).toHaveLength(1);
  });

  it('FR-003 an intent already used by another operation is refused, not replayed', async () => {
    const created = await titles.createTitle(
      titleBody() as CreateLibraryTitleDto & { organization_id: string },
      TENANT,
      ACTOR,
    );

    await expect(
      titles.updateTitle(created.id, TENANT, ACTOR, {
        title: 'Atlas of Rivers',
        intent_id: 'intent-fr003-title-create',
      } as UpdateLibraryTitleDto),
    ).rejects.toThrow(ConflictException);
    expect(db.tx.library_titles.updateMany).not.toHaveBeenCalled();
  });

  it('FR-003 a title edit replayed with its intent applies once and returns the edited row', async () => {
    const created = await titles.createTitle(
      titleBody() as CreateLibraryTitleDto & { organization_id: string },
      TENANT,
      ACTOR,
    );
    const edit = {
      publisher: 'River Press',
      intent_id: 'intent-fr003-title-edit',
    } as UpdateLibraryTitleDto;

    await titles.updateTitle(created.id, TENANT, ACTOR, edit);
    const replay = await titles.updateTitle(created.id, TENANT, ACTOR, edit);

    expect(db.tx.library_titles.updateMany).toHaveBeenCalledTimes(1);
    expect(replay).toEqual(
      expect.objectContaining({ publisher: 'River Press' }),
    );
    expect(db.titles[0]).not.toHaveProperty('intent_id');
  });

  it('FR-003 a copy retirement replayed with its intent returns the retired copy and appends one custody event', async () => {
    const registration = {
      title_id: 'title-fr003',
      copy_identifier: 'C-FR003-1',
      organization_id: SCHOOL,
      intent_id: 'intent-fr003-copy-register',
    } as RegisterLibraryCopyDto & { organization_id: string };
    db.titles.push({
      id: 'title-fr003',
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    const copy = await copies.registerCopy(registration, TENANT, ACTOR);

    const retire = (intent: string) =>
      copies.retireCopy(copy.id, 1, TENANT, ACTOR, intent);
    const retired = await retire('intent-fr003-copy-retire');
    const replay = await retire('intent-fr003-copy-retire');

    expect(replay).toEqual(
      expect.objectContaining({
        id: copy.id,
        status: 'retired',
        custody_version: 2,
      }),
    );
    expect(retired).toEqual(expect.objectContaining({ custody_version: 2 }));
    expect(db.tx.library_copy_custody.create).toHaveBeenCalledTimes(2);
    expect(db.copies[0]).toEqual(
      expect.objectContaining({ status: 'retired', custody_version: 2 }),
    );
  });

  it('FR-003 every mutation DTO requires a UUID intent_id; a body without one is refused', () => {
    const cases: Array<[new () => object, Record<string, unknown>]> = [
      [CreateLibraryTitleDto, { title: 'T', category: 'reference' }],
      [UpdateLibraryTitleDto, { title: 'T' }],
      [
        RegisterLibraryCopyDto,
        {
          title_id: '11111111-1111-4111-8111-111111111111',
          copy_identifier: 'C-1',
        },
      ],
      [RetireLibraryCopyDto, { expected_version: 1 }],
      [
        RegisterLibraryLicenceDto,
        {
          entitlement_ref: 'ENT-1',
          concurrency_limit: 1,
          expires_at: '2027-01-31T23:59:59Z',
        },
      ],
      [ChangeLibraryLicenceDto, { expected_version: 1 }],
    ];
    for (const [cls, body] of cases) {
      const errors = validateSync(plainToInstance(cls, body), {
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      expect(errors.map((e) => e.property)).toContain('intent_id');
    }
    const withIntent = validateSync(
      plainToInstance(RetireLibraryCopyDto, {
        expected_version: 1,
        intent_id: '22222222-2222-4222-8222-222222222222',
      }),
      { whitelist: true, forbidNonWhitelisted: true },
    );
    expect(withIntent).toHaveLength(0);
  });
});
