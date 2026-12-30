import { HttpException, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { CounselingActor } from './counseling-actor';
import { CounselingCapabilityService } from './counseling-capability.service';
import { CounselingCaseNotesController } from './counseling-case-notes.controller';
import { CounselingCaseNotesService } from './counseling-case-notes.service';
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import { CreateCaseNoteDto } from './dto/case-note.dto';
import { PlaceHoldDto } from './dto/safeguarding.dto';

/**
 * US-10.5: preserve safeguarding evidence under its own purpose.
 * Scenario BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001.
 */
const TENANT = '10000000-0000-4000-8000-0000000050a1';
const SCHOOL = '20000000-0000-4000-8000-0000000050d1';
const CASE_ID = '60000000-0000-4000-8000-0000000050e2';
const COUNSELLOR = '30000000-0000-4000-8000-0000000050a3';
const TEACHER_T = '30000000-0000-4000-8000-0000000050a2';
const LEAD = '30000000-0000-4000-8000-0000000050a6';

const counsellor: CounselingActor = { tenantId: TENANT, actorId: COUNSELLOR };
const teacher: CounselingActor = { tenantId: TENANT, actorId: TEACHER_T };
const lead: CounselingActor = { tenantId: TENANT, actorId: LEAD };

type Row = Record<string, unknown>;

function world() {
  const grants: Record<string, string[]> = {
    [COUNSELLOR]: [
      'counseling.note.write',
      'counseling.note.read',
      'counseling.safeguarding.hold',
      'counseling.safeguarding.read',
    ],
    [TEACHER_T]: ['counseling.referral.create'],
    [LEAD]: ['counseling.safeguarding.release'],
  };
  const holds: Row[] = [];
  const notes: Row[] = [
    {
      id: 'note-1',
      version: 1,
      prev_version_id: null,
      author_principal_id: COUNSELLOR,
      body_encrypted: 'enc(original wording)',
      request_digest: 'digest-1',
      intent_id: 'intent-note-1',
      created_at: new Date('2026-11-12T08:00:00.000Z'),
    },
  ];
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, value]) => row[key] === value);
  const tx = {
    counseling_cases: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
    },
    counseling_case_assignments: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(
          where.professional_principal_id === COUNSELLOR
            ? { id: 'assignment-1' }
            : null,
        ),
      ),
    },
    counseling_case_note_versions: {
      findFirst: jest.fn(({ where }: { where: Row }) => {
        if (where.intent_id !== undefined) {
          return Promise.resolve(
            notes.find((row) => row.intent_id === where.intent_id) ?? null,
          );
        }
        return Promise.resolve(notes[notes.length - 1] ?? null);
      }),
      findMany: jest.fn(() => Promise.resolve([...notes].reverse())),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = {
          id: `note-${notes.length + 1}`,
          created_at: new Date('2026-11-12T09:00:00.000Z'),
          ...data,
        };
        notes.push(row);
        return Promise.resolve(row);
      }),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    counseling_safeguarding_holds: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(holds.find((row) => matches(row, where)) ?? null),
      ),
      findMany: jest.fn(() => Promise.resolve([...holds])),
      create: jest.fn(({ data }: { data: Row }) => {
        const row = {
          id: `hold-${holds.length + 1}`,
          state: 'ACTIVE',
          placed_at: new Date('2026-11-12T08:30:00.000Z'),
          released_at: null,
          ...data,
        };
        holds.push(row);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
        const hit = holds.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return Promise.resolve({ count: hit.length });
      }),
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
      (_tenant: string, _school: string, actor: string, id: string) =>
        Promise.resolve((grants[actor] ?? []).includes(id)),
    ),
  } as unknown as CounselingCapabilityService;
  const encryption = {
    encrypt: jest.fn((text: string) => `enc(${text})`),
    decrypt: jest.fn((text: string) => text.slice(4, -1)),
  };
  const auditService = audit as unknown as AuditService;
  return {
    tx,
    holds,
    notes,
    notesService: new CounselingCaseNotesService(
      prisma as never,
      encryption as never,
      auditService,
      capability,
    ),
    holdService: new CounselingSafeguardingService(
      prisma as never,
      auditService,
      capability,
    ),
  };
}

const hold = (over: Partial<PlaceHoldDto> = {}) =>
  ({
    purpose: 'SAFEGUARDING_EVIDENCE',
    retention_authority_ref: 'RET-AUTH-2026-07',
    intent_id: '90000000-0000-4000-8000-000000005001',
    ...over,
  }) as PlaceHoldDto;

describe('US-10.5 BP-COUNSEL-SAFEGUARDING-EVIDENCE-AC-001: Ordinary note editing cannot destroy held evidence or expose it', () => {
  it('ordinary note editing cannot destroy held evidence: an amendment while a hold exists appends a version and touches no hold', async () => {
    const w = world();
    await w.holdService.placeHold(counsellor, CASE_ID, hold());
    const heldBefore = JSON.stringify(w.holds);
    const amended = await w.notesService.appendNote(counsellor, CASE_ID, {
      body: 'amended wording',
      base_version: 1,
      intent_id: 'intent-note-2',
    } as CreateCaseNoteDto);
    expect(amended.version).toBe(2);
    expect(amended.prev_version_id).toBe('note-1');
    expect(w.notes[0].body_encrypted).toBe('enc(original wording)');
    expect(JSON.stringify(w.holds)).toBe(heldBefore);
    expect(w.tx.counseling_case_note_versions.update).not.toHaveBeenCalled();
    expect(
      w.tx.counseling_case_note_versions.updateMany,
    ).not.toHaveBeenCalled();
    expect(w.tx.counseling_case_note_versions.delete).not.toHaveBeenCalled();
    expect(
      w.tx.counseling_case_note_versions.deleteMany,
    ).not.toHaveBeenCalled();
    expect(
      w.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
    expect(w.tx.counseling_safeguarding_holds.delete).not.toHaveBeenCalled();
    expect(
      w.tx.counseling_safeguarding_holds.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('a delete attempt has no route: the note controller declares only POST and GET', () => {
    const proto = CounselingCaseNotesController.prototype as unknown as Record<
      string,
      unknown
    >;
    const methods = Object.getOwnPropertyNames(proto)
      .filter((name) => name !== 'constructor')
      .map((name) => Reflect.getMetadata(METHOD_METADATA, proto[name]))
      .filter((method) => method !== undefined)
      .sort();
    expect(methods).toEqual([RequestMethod.GET, RequestMethod.POST].sort());
  });

  it('cannot expose held evidence to a referrer: teacher T gets the case 404 and no hold row is read', async () => {
    const w = world();
    await w.holdService.placeHold(counsellor, CASE_ID, hold());
    const err = await w.holdService
      .listHolds(teacher, CASE_ID, { limit: 25 })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(404);
    expect(JSON.stringify((err as HttpException).getResponse())).not.toContain(
      CASE_ID,
    );
    expect(w.tx.counseling_safeguarding_holds.findMany).not.toHaveBeenCalled();
  });

  it('the assigned professional with the read capability sees the hold, without content', async () => {
    const w = world();
    await w.holdService.placeHold(counsellor, CASE_ID, hold());
    const page = await w.holdService.listHolds(counsellor, CASE_ID, {
      limit: 25,
    });
    expect(page.items).toHaveLength(1);
    expect(Object.keys(page.items[0]).sort()).toEqual([
      'expires_at',
      'id',
      'legal_hold',
      'placed_at',
      'purpose',
      'released_at',
      'retention_authority_ref',
      'state',
    ]);
  });

  it('expiry/legal hold follow the independently approved safeguarding contract: a legal hold blocks release and changes nothing', async () => {
    const w = world();
    const placed = await w.holdService.placeHold(
      counsellor,
      CASE_ID,
      hold({ legal_hold: true }),
    );
    const err = await w.holdService
      .releaseHold(lead, CASE_ID, placed.id, {
        authority_ref: 'RETENTION-ELAPSED-2026',
      })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(
      ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE,
    );
    expect(w.holds[0].state).toBe('ACTIVE');
    expect(
      w.tx.counseling_safeguarding_holds.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('release without a legal hold needs its own capability, not the hold or note capability', async () => {
    const w = world();
    const placed = await w.holdService.placeHold(counsellor, CASE_ID, hold());
    const denied = await w.holdService
      .releaseHold(counsellor, CASE_ID, placed.id, { authority_ref: 'X-1' })
      .catch((e: unknown) => e);
    expect((denied as HttpException).getStatus()).toBe(404);
    const released = await w.holdService.releaseHold(lead, CASE_ID, placed.id, {
      authority_ref: 'RET-AUTH-2026-07',
    });
    expect(released.state).toBe('RELEASED');
  });
});
