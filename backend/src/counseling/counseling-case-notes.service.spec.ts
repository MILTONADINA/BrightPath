import { PrismaService } from '../prisma/prisma.service';
import { grantWorld } from '../auth/role-grants/named-grant-route.spec-helper';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { counselingActor } from './counseling-actor';
import { noteRequestDigest } from './counseling-case-notes.helper';
import { CreateCaseNoteDto } from './dto/case-note.dto';

const TENANT = 'tenant-1';
const SCHOOL = 'org-1';
const ACTOR = 'prof-1';
const CASE_ID = '5f1d0c2e-0000-4000-8000-0000000000aa';
const INTENT = 'intent-note-append-01';
const BODY = 'counsellor observed withdrawal in the morning session';

const actor = { tenantId: TENANT, actorId: ACTOR };

const dto = (over: Partial<CreateCaseNoteDto> = {}): CreateCaseNoteDto =>
  ({ body: BODY, intent_id: INTENT, ...over }) as CreateCaseNoteDto;

const storedVersion = (over: Record<string, unknown> = {}) => ({
  id: 'ver-1',
  version: 1,
  prev_version_id: null,
  author_principal_id: ACTOR,
  body_encrypted: `enc(${BODY})`,
  request_digest: noteRequestDigest(CASE_ID, { body: BODY }),
  created_at: new Date('2026-11-10T09:00:00.000Z'),
  ...over,
});

function harness(options: { granted?: boolean; assigned?: boolean } = {}) {
  const tx = {
    counseling_cases: {
      findFirst: jest.fn().mockResolvedValue({
        id: CASE_ID,
        organization_id: SCHOOL,
      }),
    },
    counseling_case_assignments: {
      findFirst: jest
        .fn()
        .mockResolvedValue(options.assigned === false ? null : { id: 'asg-1' }),
    },
    counseling_case_note_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(async ({ data }) => ({
        id: 'ver-new',
        created_at: new Date('2026-11-10T09:00:00.000Z'),
        ...data,
      })),
    },
  };
  const prisma = { ...tx, $transaction: jest.fn((cb) => cb(tx)) };
  const encryption = {
    encrypt: jest.fn((text: string) => `enc(${text})`),
    decrypt: jest.fn((text: string) => text.slice(4, -1)),
  };
  const audit = {
    log: jest.fn(),
    logAwait: jest.fn().mockResolvedValue(undefined),
  };
  const capability = {
    has: jest.fn().mockResolvedValue(options.granted !== false),
  } as unknown as CounselingCapabilityService;
  const service = new CounselingCaseNotesService(
    prisma as never,
    encryption as never,
    audit as unknown as AuditService,
    capability,
  );
  return { service, tx, prisma, encryption, audit, capability };
}

function responseOf(error: unknown): Record<string, unknown> {
  return (error as NotFoundException).getResponse() as Record<string, unknown>;
}

describe('counseling case notes (FR-001, FR-007)', () => {
  it('FR-001: an amendment is a new version linked to its predecessor, and the stored version is not rewritten', async () => {
    const { service, tx } = harness();
    tx.counseling_case_note_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(storedVersion({ id: 'ver-1', version: 1 }));

    const out = await service.appendNote(
      actor,
      CASE_ID,
      dto({
        body: 'amended wording',
        base_version: 1,
        intent_id: 'intent-amend-01',
      }),
    );

    expect(tx.counseling_case_note_versions.create).toHaveBeenCalledTimes(1);
    expect(tx.counseling_case_note_versions.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_ID,
        version: 2,
        prev_version_id: 'ver-1',
        author_principal_id: ACTOR,
        intent_id: 'intent-amend-01',
      }),
    });
    const written =
      tx.counseling_case_note_versions.create.mock.calls[0][0].data;
    expect(written.body_encrypted).toBe('enc(amended wording)');
    expect(out).toMatchObject({
      version: 2,
      prev_version_id: 'ver-1',
      body: 'amended wording',
    });
  });

  it('FR-001: the first note is version 1 and its body is stored encrypted, never in plaintext', async () => {
    const { service, tx, audit } = harness();

    await service.appendNote(actor, CASE_ID, dto());

    const written =
      tx.counseling_case_note_versions.create.mock.calls[0][0].data;
    expect(written).toMatchObject({ version: 1, prev_version_id: null });
    expect(written.body_encrypted).toBe(`enc(${BODY})`);
    expect(written.body_encrypted).not.toBe(BODY);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        resourceType: 'CounselingCaseNote',
      }),
      { tx: expect.anything() },
    );
  });

  it('FR-001: a stale base version is refused with 409 and nothing is written', async () => {
    const { service, tx } = harness();
    tx.counseling_case_note_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(storedVersion({ version: 2 }));

    const attempt = service.appendNote(
      actor,
      CASE_ID,
      dto({ base_version: 1 }),
    );

    await expect(attempt).rejects.toBeInstanceOf(DomainException);
    await expect(attempt).rejects.toMatchObject({
      code: 'COUNSELING.VERSION.CONFLICT',
      status: 409,
    });
    expect(tx.counseling_case_note_versions.create).not.toHaveBeenCalled();
  });

  it('FR-001: a replay of the same intent returns the stored version and writes nothing', async () => {
    const { service, tx } = harness();
    tx.counseling_case_note_versions.findFirst.mockResolvedValueOnce(
      storedVersion(),
    );

    const out = await service.appendNote(actor, CASE_ID, dto());

    expect(out).toMatchObject({ id: 'ver-1', version: 1, body: BODY });
    expect(tx.counseling_case_note_versions.create).not.toHaveBeenCalled();
  });

  it('FR-001: the same intent with a different request is a 409 intent conflict, never a second version', async () => {
    const { service, tx } = harness();
    tx.counseling_case_note_versions.findFirst.mockResolvedValueOnce(
      storedVersion({ request_digest: 'a'.repeat(64) }),
    );

    await expect(
      service.appendNote(actor, CASE_ID, dto()),
    ).rejects.toMatchObject({
      code: 'COUNSELING.INTENT.CONFLICT',
      status: 409,
    });
    expect(tx.counseling_case_note_versions.create).not.toHaveBeenCalled();
  });

  it('FR-001: without the note capability a write is denied, audited without note text, and reveals nothing', async () => {
    const { service, tx, audit } = harness({ granted: false });

    let thrown: unknown;
    try {
      await service.appendNote(actor, CASE_ID, dto());
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(NotFoundException);
    expect(responseOf(thrown)).toEqual({
      statusCode: 404,
      error: 'Not Found',
      code: 'COUNSELING.CASE.NOT_FOUND',
      message: 'Counseling case not found.',
    });
    expect(tx.counseling_case_note_versions.create).not.toHaveBeenCalled();
    expect(audit.log).toHaveBeenCalledWith({
      tenantId: TENANT,
      userId: ACTOR,
      action: 'READ',
      resourceType: 'CounselingCase',
      changes: {
        scope: 'case_denied',
        operation: 'counseling.note.append',
        category: 'note',
        purpose: 'counseling.note.write',
      },
    });
    expect(JSON.stringify(audit.log.mock.calls)).not.toContain(BODY);
  });

  it('FR-001: an absent case and an existing case the caller may not read produce the same denial', async () => {
    const absent = harness();
    absent.tx.counseling_cases.findFirst.mockResolvedValueOnce(null);
    const denied = harness({ granted: false });

    const response = async (h: ReturnType<typeof harness>) => {
      try {
        await h.service.listNotes(actor, CASE_ID, { limit: 25 });
      } catch (error) {
        return responseOf(error);
      }
      throw new Error('expected a denial');
    };

    expect(await response(denied)).toEqual(await response(absent));
  });

  it('FR-001: notes are listed newest first, capped at the page size, with a cursor, and decrypted only on this path', async () => {
    const { service, tx, encryption, audit } = harness();
    tx.counseling_case_note_versions.findMany.mockResolvedValueOnce([
      storedVersion({ id: 'ver-3', version: 3, body_encrypted: 'enc(third)' }),
      storedVersion({ id: 'ver-2', version: 2, body_encrypted: 'enc(second)' }),
      storedVersion({ id: 'ver-1', version: 1, body_encrypted: 'enc(first)' }),
    ]);

    const page = await service.listNotes(actor, CASE_ID, { limit: 2 });

    expect(tx.counseling_case_note_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL, case_id: CASE_ID },
        orderBy: { version: 'desc' },
        take: 3,
      }),
    );
    expect(page.items.map((n) => n.body)).toEqual(['third', 'second']);
    expect(page.next_cursor).toBe('ver-2');
    expect(encryption.decrypt).toHaveBeenCalledTimes(2);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        resourceType: 'CounselingCaseNote',
      }),
    );
  });

  it('FR-007: a capability alone is not enough; without a current assignment the caller gets the same 404', async () => {
    const { service, audit } = harness({ assigned: false });

    await expect(
      service.listNotes(actor, CASE_ID, { limit: 25 }),
    ).rejects.toMatchObject({
      status: 404,
    });
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-007: the current-assignment predicate is scoped by tenant, school and case, and excludes closed intervals', async () => {
    const { service, tx, capability } = harness();

    await service.listNotes(actor, CASE_ID, { limit: 25 });

    expect(capability.has).toHaveBeenCalledWith(
      TENANT,
      SCHOOL,
      ACTOR,
      COUNSELING_CAPABILITY.NOTE_READ,
    );
    expect(tx.counseling_case_assignments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_ID,
        professional_principal_id: ACTOR,
        effective_to: null,
      },
      select: { id: true },
    });
    expect(tx.counseling_cases.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: TENANT, id: CASE_ID } }),
    );
  });

  it('FR-007: the capability source grants nothing without a stored named grant', async () => {
    const source = new CounselingCapabilityService(
      grantWorld().db as PrismaService,
    );
    expect(Object.values(COUNSELING_CAPABILITY).length).toBeGreaterThan(0);
    for (const capability of Object.values(COUNSELING_CAPABILITY)) {
      await expect(source.has(TENANT, SCHOOL, ACTOR, capability)).resolves.toBe(
        false,
      );
    }
  });

  it('FR-007: a request without a verified tenant or actor fails closed before any read', () => {
    expect(() => counselingActor({ user: { sub: ACTOR } })).toThrow(
      ForbiddenException,
    );
    expect(() => counselingActor({ user: { tenant_id: TENANT } })).toThrow();
  });

  it('FR-007: the note routes carry no role list, declare @SkipRoles, and hand the verified actor to the service', async () => {
    for (const handler of [
      CounselingCaseNotesController.prototype.appendNote,
      CounselingCaseNotesController.prototype.listNotes,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
    }
    const service = { appendNote: jest.fn(), listNotes: jest.fn() };
    const controller = new CounselingCaseNotesController(
      service as unknown as CounselingCaseNotesService,
    );
    const req = { user: { sub: ACTOR, tenant_id: TENANT } };

    await controller.listNotes(CASE_ID, { limit: 25 }, req as never);

    expect(service.listNotes).toHaveBeenCalledWith(actor, CASE_ID, {
      limit: 25,
    });
  });
});
