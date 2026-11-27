/**
 * Feature 72 (BPB-LMS-VIDEO-PROVIDER) row spec FR-005 (BP-BLUEPRINT-0667-001):
 * provider/account/session identities, operation and version state and the
 * minimum reconciled metadata live in a separate integration partition.
 * Meeting secrets and raw recording or storage URLs never appear in timetable
 * or course-material rows; contract validation rejects them in favour of
 * opaque identities, and NestJS issues exact short-lived capabilities.
 *
 * Written per the 2026-11-10 owner order; NOT run by the coder.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  FORBIDDEN_PROVIDER_KEYS,
  isOpaqueProviderIdentity,
} from '../common/graph-lms-video-provider-policy-helper';
import { SandboxVideoProviderAdapter } from '../integrations/video-adapters/sandbox-video-provider.adapter';
import { mapCreatedCourseMaterial } from './lms-material-create.helper';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import {
  LMS_VIDEO_OPAQUE_REF_KEYS,
  assertLmsVideoContract,
  findLmsVideoContractViolations,
} from './lms-video-contract.guard';

function rejectionOf(fn: () => void): DomainException {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    return error as DomainException;
  }
  throw new Error('expected a contract rejection');
}

function modelFields(name: string): string[] {
  const schema = fs.readFileSync(
    path.resolve(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );
  const block = new RegExp(`^model ${name} \\{([\\s\\S]*?)^\\}`, 'm').exec(
    schema,
  );
  expect(block).not.toBeNull();
  return (block as RegExpExecArray)[1]
    .split('\n')
    .map((line) => line.trim().split(/\s+/)[0])
    .filter((field) => /^[a-z_]+$/.test(field));
}

const D = new Date('2026-11-12T00:00:00.000Z');

function storedMaterial(over: Record<string, unknown> = {}) {
  return {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    tenant_id: '11111111-1111-4111-8111-111111111111',
    organization_id: '22222222-2222-4222-8222-222222222222',
    course_id: null,
    subject_id: null,
    class_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    title: 'Lesson notes',
    description: null,
    material_type: 'document',
    file_url: null,
    external_url: null,
    file_size_bytes: null,
    duration_seconds: null,
    uploaded_by: '44444444-4444-4444-8444-444444444444',
    visibility: 'students_only',
    display_order: null,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

describe('FR-005 provider identities in a separate partition; opaque identities only in course and timetable rows', () => {
  it.each([...FORBIDDEN_PROVIDER_KEYS])(
    'FR-005: a course or timetable row carrying %s is rejected',
    (key) => {
      for (const subject of ['course_material', 'timetable_entry']) {
        const error = rejectionOf(() =>
          assertLmsVideoContract({ id: 'row-1', [key]: 'any-value' }, subject),
        );
        expect(error.code).toBe(ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED);
        expect(error.details).toMatchObject({
          subject,
          violations: [{ path: `$.${key}`, reason: 'forbidden_key' }],
        });
      }
    },
  );

  it.each([
    'https://meet.example.test/j/1?pwd=abc',
    'https://meet.example.test/j/1?passcode=abc',
    'https://cdn.example.test/r.mp4?token=abc',
    'https://bucket.example.test/o?X-Amz-Signature=abc',
    'https://storage.googleapis.test/o?X-Goog-Signature=abc',
    'https://blob.example.test/o?sv=2024&se=2026&sig=abc',
    'https://user:pass@video.example.test/room',
  ])(
    'FR-005: a free-text field holding the secret-bearing URL %s is rejected',
    (url) => {
      const violations = findLmsVideoContractViolations({
        id: 'row-1',
        notes: url,
      });
      expect(violations).toEqual([{ path: '$.notes', reason: 'secret_url' }]);
    },
  );

  it('FR-005: ordinary links, empty forbidden keys and opaque identities pass', () => {
    expect(
      findLmsVideoContractViolations({
        id: 'row-1',
        external_url: 'https://www.example.test/reading-list?page=2',
        join_url: null,
        meeting_password: '',
        video_lesson_ref: 'lesson_5f2c9a0e1b7d',
        provider_session_ref: 'sess:9b1e7c2a4d',
        storage_object_ref: 'obj_rec_00000001',
      }),
    ).toEqual([]);
  });

  it.each([...LMS_VIDEO_OPAQUE_REF_KEYS])(
    'FR-005: reference key %s must hold an opaque identity, never a locator',
    (key) => {
      expect(
        findLmsVideoContractViolations({
          [key]: 'https://meet.example.test/j/1',
        }),
      ).toEqual([{ path: `$.${key}`, reason: 'not_opaque' }]);
      expect(
        findLmsVideoContractViolations({ [key]: 'ref_0000000001' }),
      ).toEqual([]);
    },
  );

  it('FR-005: nested rows are checked and the reported paths are bounded', () => {
    const rows = Array.from({ length: 25 }, (_, i) => ({
      id: `r${i}`,
      join_password: 'x',
    }));
    const error = rejectionOf(() =>
      assertLmsVideoContract({ data: rows }, 'course_material'),
    );
    const details = error.details as {
      violations: unknown[];
      truncated: boolean;
    };
    expect(details.violations).toHaveLength(20);
    expect(details.truncated).toBe(true);
  });

  it('FR-005: the course-material serializer refuses to emit a stored secret-bearing URL', () => {
    expect(() =>
      mapCreatedCourseMaterial(
        storedMaterial({
          file_url: 'https://cdn.example.test/r.mp4?token=abc',
        }) as never,
      ),
    ).toThrow(DomainException);
    expect(mapCreatedCourseMaterial(storedMaterial() as never).id).toBe(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    );
  });

  it('FR-005: the course-material write path rejects a secret before any read of references or write', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: '11111111-1111-4111-8111-111111111111',
        }),
      },
      course_materials: { create: jest.fn() },
      courses: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      subjects: { findFirst: jest.fn() },
      organizations: { findMany: jest.fn() },
    };
    const service = new LmsMaterialsCreateService(prisma as never, {} as never);
    await expect(
      service.create('44444444-4444-4444-8444-444444444444', {
        title: 'Live lesson',
        material_type: 'video',
        class_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
        external_url: 'https://meet.example.test/j/1?pwd=abc',
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED,
    });
    expect(prisma.classes.findFirst).not.toHaveBeenCalled();
    expect(prisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('FR-005: provider identities live only in the integration partition tables', () => {
    const providerColumns = new Set([
      ...FORBIDDEN_PROVIDER_KEYS,
      'provider_ref',
      'provider_session_ref',
      'provider_account_ref',
      'capability_hash',
      'storage_object_ref',
    ]);
    for (const model of [
      'course_materials',
      'timetable_entries',
      'timetables',
      'lms_lessons',
    ]) {
      expect(
        modelFields(model).filter((field) => providerColumns.has(field)),
      ).toEqual([]);
    }
    expect(modelFields('lms_provider_sessions')).toEqual(
      expect.arrayContaining([
        'tenant_id',
        'organization_id',
        'lesson_id',
        'lesson_version',
        'provider_account_ref',
        'provider_session_ref',
        'reconciliation_state',
      ]),
    );
    expect(modelFields('lms_join_grants')).toEqual(
      expect.arrayContaining(['capability_hash', 'expires_at']),
    );
    // No partition table stores a raw join URL, password or recording URL either.
    for (const model of [
      'lms_provider_sessions',
      'lms_join_grants',
      'lms_recordings',
    ]) {
      expect(
        modelFields(model).filter((field) =>
          FORBIDDEN_PROVIDER_KEYS.includes(field),
        ),
      ).toEqual([]);
    }
  });

  it('FR-005: the provider adapter yields opaque session identities and non-URL handoffs only', async () => {
    const adapter = new SandboxVideoProviderAdapter();
    const created = await adapter.createRoom({
      accountRef: 'acct_sbx_0001',
      correlationKey: 'lesson:l1:v1',
      startsAt: new Date('2026-11-20T06:00:00Z'),
      endsAt: new Date('2026-11-20T06:40:00Z'),
    });
    expect(created.kind).toBe('created');
    const ref = (created as { providerSessionRef: string }).providerSessionRef;
    expect(isOpaqueProviderIdentity(ref)).toBe(true);
    const handoff = await adapter.issueParticipantHandoff({
      accountRef: 'acct_sbx_0001',
      providerSessionRef: ref,
      participantKey: 'pk_0000000000000001',
      expiresAt: new Date('2026-11-20T06:05:00Z'),
    });
    expect(handoff.kind).toBe('issued');
    expect((handoff as { handoffToken: string }).handoffToken).not.toMatch(
      /^https?:\/\//,
    );
  });
});

describe('BP-BLUEPRINT-0667-001 FR-005 trace', () => {
  it('BP-BLUEPRINT-0667-001 FR-005: course and timetable rows carrying meeting secrets or raw recording URLs are rejected, opaque identities pass', () => {
    for (const subject of ['course_material', 'timetable_entry']) {
      const error = rejectionOf(() =>
        assertLmsVideoContract({ id: 'row-1', join_password: 'x' }, subject),
      );
      expect(error.code).toBe(ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED);
    }
    expect(
      findLmsVideoContractViolations({
        id: 'r',
        notes: 'https://cdn.example.test/r.mp4?token=abc',
      }),
    ).toEqual([{ path: '$.notes', reason: 'secret_url' }]);
    expect(
      findLmsVideoContractViolations({
        id: 'r',
        provider_session_ref: 'opaque-ref-1',
      }),
    ).toEqual([]);
    expect(() =>
      mapCreatedCourseMaterial(
        storedMaterial({
          file_url: 'https://cdn.example.test/r.mp4?token=abc',
        }) as never,
      ),
    ).toThrow(DomainException);
  });
});
