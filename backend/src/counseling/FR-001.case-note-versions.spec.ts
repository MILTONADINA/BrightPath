import { HttpException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Prisma } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CreateCaseNoteDto } from './dto/case-note.dto';

/**
 * FR-001 (BP-COUNSEL-CASE-NOTE-001, AC BP-COUNSEL-CASE-NOTE-AC-001): a case
 * note is created or corrected only under the assigned counseling purpose
 * (capability counseling.note.write plus a current CaseAssignment), every prior
 * version survives an amendment, and referrers and ordinary administrators are
 * refused with the existence-hiding 404.
 */
const TENANT = '10000000-0000-4000-8000-000000001001';
const SCHOOL = '20000000-0000-4000-8000-000000001001';
const CASE_ID = '60000000-0000-4000-8000-000000001001';
const COUNSELLOR = '30000000-0000-4000-8000-000000001001';
const REFERRER = '30000000-0000-4000-8000-000000001002';
const ADMIN = '30000000-0000-4000-8000-000000001003';
const INTENT_1 = '70000000-0000-4000-8000-000000001001';
const INTENT_2 = '70000000-0000-4000-8000-000000001002';
const INTENT_3 = '70000000-0000-4000-8000-000000001003';

const NOTE_WRITE = 'counseling.note.write';
const NOTE_READ = 'counseling.note.read';

const actor = (actorId: string): CounselingActor => ({
  tenantId: TENANT,
  actorId,
});

const note = (over: Partial<CreateCaseNoteDto> = {}): CreateCaseNoteDto =>
  ({
    body: 'Initial professional observation',
    intent_id: INTENT_1,
    ...over,
  }) as CreateCaseNoteDto;

interface Principal {
  capabilities: string[];
  assigned: boolean;
}

interface Row {
  id: string;
  tenant_id: string;
  organization_id: string;
  case_id: string;
  version: number;
  prev_version_id: string | null;
  author_principal_id: string;
  body_encrypted: string;
  intent_id: string;
  request_digest: string;
  created_at: Date;
}

/**
 * In-memory case, assignment and note-version tables. Each principal holds an
 * explicit capability set and an assignment flag; no role label exists here.
 */
function harness(principals: Record<string, Principal>) {
  const rows: Row[] = [];
  const tx = {
    counseling_cases: {
      findFirst: jest.fn(() =>
        Promise.resolve({ id: CASE_ID, organization_id: SCHOOL }),
      ),
    },
    counseling_case_assignments: {
      findFirst: jest.fn(
        ({ where }: { where: { professional_principal_id: string } }) =>
          Promise.resolve(
            principals[where.professional_principal_id]?.assigned
              ? { id: `assignment-${where.professional_principal_id}` }
              : null,
          ),
      ),
    },
    counseling_case_note_versions: {
      findFirst: jest.fn(
        ({ where }: { where: { case_id: string; intent_id?: string } }) => {
          const scoped = rows.filter((row) => row.case_id === where.case_id);
          if (where.intent_id !== undefined) {
            return Promise.resolve(
              scoped.find((row) => row.intent_id === where.intent_id) ?? null,
            );
          }
          const latest = [...scoped].sort((a, b) => b.version - a.version)[0];
          return Promise.resolve(latest ?? null);
        },
      ),
      findMany: jest.fn(({ take }: { take: number }) =>
        Promise.resolve(
          [...rows].sort((a, b) => b.version - a.version).slice(0, take),
        ),
      ),
      create: jest.fn(({ data }: { data: Omit<Row, 'id' | 'created_at'> }) => {
        const row: Row = {
          ...data,
          id: `note-version-${rows.length + 1}`,
          created_at: new Date('2026-11-12T09:00:00.000Z'),
        };
        rows.push(row);
        return Promise.resolve(row);
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn(
      (_tenant: string, _school: string, actorId: string, id: string) =>
        Promise.resolve(
          principals[actorId]?.capabilities.includes(id) ?? false,
        ),
    ),
  };
  const encryption = {
    encrypt: jest.fn((plain: string) => `enc:${plain}`),
    decrypt: jest.fn((cipher: string) => cipher.replace(/^enc:/, '')),
  };
  const service = new CounselingCaseNotesService(
    prisma as never,
    encryption as never,
    audit as unknown as AuditService,
    capability as unknown as CounselingCapabilityService,
  );
  return { service, tx, rows, audit, capability };
}

const assignedCounsellor: Principal = {
  capabilities: [NOTE_WRITE, NOTE_READ],
  assigned: true,
};

async function refusal(run: Promise<unknown>): Promise<HttpException> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(HttpException);
    return error as HttpException;
  }
  throw new Error('expected a refusal');
}

const HIDDEN_CASE = {
  statusCode: 404,
  error: 'Not Found',
  code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
  message: 'Counseling case not found.',
};

describe('FR-001 BP-COUNSEL-CASE-NOTE-001: case notes are append-only versions under capability plus assignment', () => {
  it('creates the first version under counseling.note.write plus a current assignment', async () => {
    const h = harness({ [COUNSELLOR]: assignedCounsellor });
    const created = await h.service.appendNote(
      actor(COUNSELLOR),
      CASE_ID,
      note(),
    );
    expect(created).toMatchObject({
      version: 1,
      prev_version_id: null,
      author_principal_id: COUNSELLOR,
      body: 'Initial professional observation',
    });
    expect(h.capability.has).toHaveBeenCalledWith(
      TENANT,
      SCHOOL,
      COUNSELLOR,
      NOTE_WRITE,
    );
    expect(h.tx.counseling_case_assignments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          case_id: CASE_ID,
          professional_principal_id: COUNSELLOR,
          effective_to: null,
        }),
      }),
    );
    // The body is stored encrypted, never as plain text.
    expect(h.rows[0].body_encrypted).toBe(
      'enc:Initial professional observation',
    );
    expect(h.rows[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
  });

  it('an amendment appends a new version linked to prev_version_id and the prior version stays readable', async () => {
    const h = harness({ [COUNSELLOR]: assignedCounsellor });
    const first = await h.service.appendNote(
      actor(COUNSELLOR),
      CASE_ID,
      note(),
    );
    const amended = await h.service.appendNote(
      actor(COUNSELLOR),
      CASE_ID,
      note({
        body: 'Corrected observation',
        base_version: 1,
        intent_id: INTENT_2,
      }),
    );
    expect(amended.version).toBe(2);
    expect(amended.prev_version_id).toBe(first.id);
    expect(h.tx.counseling_case_note_versions.create).toHaveBeenCalledTimes(2);
    // No version is ever updated or deleted in place.
    expect(h.tx.counseling_case_note_versions.update).not.toHaveBeenCalled();
    expect(
      h.tx.counseling_case_note_versions.updateMany,
    ).not.toHaveBeenCalled();
    expect(h.tx.counseling_case_note_versions.delete).not.toHaveBeenCalled();
    expect(
      h.tx.counseling_case_note_versions.deleteMany,
    ).not.toHaveBeenCalled();

    const page = await h.service.listNotes(actor(COUNSELLOR), CASE_ID, {
      limit: 25,
    });
    expect(page.items.map((item) => item.version)).toEqual([2, 1]);
    expect(page.items[1]).toMatchObject({
      id: first.id,
      body: 'Initial professional observation',
      prev_version_id: null,
    });
    expect(page.items[0]).toMatchObject({
      body: 'Corrected observation',
      prev_version_id: first.id,
    });
    expect(page.next_cursor).toBeNull();
  });

  it('a stale base_version is refused with 409 COUNSELING.VERSION.CONFLICT and writes nothing', async () => {
    const h = harness({ [COUNSELLOR]: assignedCounsellor });
    await h.service.appendNote(actor(COUNSELLOR), CASE_ID, note());
    await h.service.appendNote(
      actor(COUNSELLOR),
      CASE_ID,
      note({ body: 'v2', base_version: 1, intent_id: INTENT_2 }),
    );
    const error = await refusal(
      h.service.appendNote(
        actor(COUNSELLOR),
        CASE_ID,
        note({ body: 'stale', base_version: 1, intent_id: INTENT_3 }),
      ),
    );
    expect(error.getStatus()).toBe(409);
    expect(error.getResponse()).toMatchObject({
      code: ErrorCode.COUNSELING_VERSION_CONFLICT,
    });
    expect(h.rows).toHaveLength(2);
  });

  it('a concurrent writer that wins the version key turns the loser into 409, never a second version', async () => {
    const h = harness({ [COUNSELLOR]: assignedCounsellor });
    const race = new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
    h.tx.counseling_case_note_versions.create
      .mockRejectedValueOnce(race)
      .mockRejectedValueOnce(race);
    const error = await refusal(
      h.service.appendNote(actor(COUNSELLOR), CASE_ID, note()),
    );
    expect(error.getStatus()).toBe(409);
    expect(error.getResponse()).toMatchObject({
      code: ErrorCode.COUNSELING_VERSION_CONFLICT,
    });
    expect(h.rows).toHaveLength(0);
  });

  it('a replayed intent returns the stored version; the same intent with other content is 409 COUNSELING.INTENT.CONFLICT', async () => {
    const h = harness({ [COUNSELLOR]: assignedCounsellor });
    const first = await h.service.appendNote(
      actor(COUNSELLOR),
      CASE_ID,
      note(),
    );
    const replay = await h.service.appendNote(
      actor(COUNSELLOR),
      CASE_ID,
      note(),
    );
    expect(replay).toEqual(first);
    expect(h.rows).toHaveLength(1);
    const error = await refusal(
      h.service.appendNote(
        actor(COUNSELLOR),
        CASE_ID,
        note({ body: 'different text' }),
      ),
    );
    expect(error.getStatus()).toBe(409);
    expect(error.getResponse()).toMatchObject({
      code: ErrorCode.COUNSELING_INTENT_CONFLICT,
    });
  });

  it('a referrer without the note capability gets the existence-hiding 404 on write and read', async () => {
    const h = harness({
      [REFERRER]: {
        capabilities: ['counseling.referral.create'],
        assigned: false,
      },
    });
    const write = await refusal(
      h.service.appendNote(actor(REFERRER), CASE_ID, note()),
    );
    expect(write.getStatus()).toBe(404);
    expect(write.getResponse()).toEqual(HIDDEN_CASE);
    const read = await refusal(
      h.service.listNotes(actor(REFERRER), CASE_ID, { limit: 25 }),
    );
    expect(read.getResponse()).toEqual(HIDDEN_CASE);
    expect(JSON.stringify(read.getResponse())).not.toContain(CASE_ID);
    expect(h.tx.counseling_case_note_versions.create).not.toHaveBeenCalled();
    expect(h.tx.counseling_case_note_versions.findMany).not.toHaveBeenCalled();
  });

  it('an administrator holding the capability but no current assignment gets the same 404', async () => {
    const h = harness({
      [ADMIN]: { capabilities: [NOTE_WRITE, NOTE_READ], assigned: false },
    });
    const write = await refusal(
      h.service.appendNote(actor(ADMIN), CASE_ID, note()),
    );
    expect(write.getStatus()).toBe(404);
    expect(write.getResponse()).toEqual(HIDDEN_CASE);
    const read = await refusal(
      h.service.listNotes(actor(ADMIN), CASE_ID, { limit: 25 }),
    );
    expect(read.getResponse()).toEqual(HIDDEN_CASE);
    expect(h.tx.counseling_case_note_versions.create).not.toHaveBeenCalled();
    expect(h.tx.counseling_case_note_versions.findMany).not.toHaveBeenCalled();
    // The denial audit fact carries scope and operation only.
    expect(h.audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          scope: 'case_denied',
          operation: 'counseling.note.append',
        }),
      }),
    );
    expect(JSON.stringify(h.audit.log.mock.calls)).not.toContain(
      'Initial professional observation',
    );
  });

  it('the controller exposes only POST (append) and GET (list); no PATCH or DELETE note route exists', () => {
    const proto = CounselingCaseNotesController.prototype as unknown as Record<
      string,
      unknown
    >;
    const routed = Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor')
      .map((name) => proto[name])
      .filter(
        (handler) =>
          typeof handler === 'function' &&
          Reflect.getMetadata(PATH_METADATA, handler) !== undefined,
      );
    const methods = routed.map((handler) =>
      Reflect.getMetadata(METHOD_METADATA, handler as object),
    );
    expect(methods.sort()).toEqual(
      [RequestMethod.GET, RequestMethod.POST].sort(),
    );
    for (const forbidden of [
      RequestMethod.PATCH,
      RequestMethod.PUT,
      RequestMethod.DELETE,
    ]) {
      expect(methods).not.toContain(forbidden);
    }
  });
});
