/**
 * Feature 72 behaviour tests for FR-005 / US-72.5: course-material, lesson
 * and timetable rows hold opaque identities only. Written for Jest; not run
 * by the coder (owner order).
 */
import { lastValueFrom, of } from 'rxjs';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LmsVideoContractInterceptor,
  LmsVideoContractPipe,
  assertLmsVideoContract,
  findLmsVideoContractViolations,
} from './lms-video-contract.guard';

function rejection(fn: () => void): DomainException {
  try {
    fn();
  } catch (error) {
    return error as DomainException;
  }
  throw new Error('expected a contract rejection');
}

describe('FR-005 / US-72.5 opaque-identity contract (BP-BLUEPRINT-0667-AC-001)', () => {
  const courseMaterial = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    title: 'Live algebra lesson',
    external_url: 'https://meet.example.test/j/987?pwd=leaked',
    join_password: 'p4ss',
  };
  const timetableRow = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    recording_url: 'https://cdn.example.test/raw/recording.mp4',
    storage_url: 'https://bucket.example.test/object',
  };

  it('US-72.5: rejects a course-material row carrying a join password and a secret join link', () => {
    const error = rejection(() =>
      assertLmsVideoContract(courseMaterial, 'course_material'),
    );
    expect(error).toBeInstanceOf(DomainException);
    expect(error.code).toBe(ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED);
    const details = error.details as {
      subject: string;
      violations: { path: string }[];
    };
    expect(details.subject).toBe('course_material');
    expect(details.violations.map((v) => v.path).sort()).toEqual(
      ['$.external_url', '$.join_password'].sort(),
    );
  });

  it('US-72.5: rejects a timetable row carrying raw recording and storage URLs', () => {
    const violations = findLmsVideoContractViolations(timetableRow);
    expect(violations).toEqual(
      expect.arrayContaining([
        { path: '$.recording_url', reason: 'forbidden_key' },
        { path: '$.storage_url', reason: 'forbidden_key' },
      ]),
    );
  });

  it('FR-005: the error never echoes the offending secret value', () => {
    const error = rejection(() =>
      assertLmsVideoContract(courseMaterial, 'course_material'),
    );
    const serialized = JSON.stringify(error.getResponse());
    expect(serialized).not.toContain('leaked');
    expect(serialized).not.toContain('p4ss');
  });

  it('FR-005: opaque references pass; a URL in an opaque reference field is rejected', () => {
    const lesson = {
      id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      video_lesson_ref: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
      provider_session_ref: 'sess:0123456789',
      meeting_url: null,
    };
    expect(() => assertLmsVideoContract(lesson, 'lesson')).not.toThrow();
    expect(
      findLmsVideoContractViolations({
        ...lesson,
        provider_session_ref: 'https://meet.example.test/s/1',
      }),
    ).toEqual([{ path: '$.provider_session_ref', reason: 'not_opaque' }]);
  });

  it('US-72.5: the request pipe rejects before any write and passes clean bodies through', () => {
    const pipe = new LmsVideoContractPipe('course_material');
    expect(() => pipe.transform(courseMaterial)).toThrow(DomainException);
    const clean = {
      title: 'Reading',
      external_url: 'https://www.example.test/notes',
    };
    expect(pipe.transform(clean)).toBe(clean);
  });

  it('US-72.5: the serializer interceptor fails closed instead of emitting a secret', async () => {
    const interceptor = new LmsVideoContractInterceptor('timetable');
    const ctx = {} as ExecutionContext;
    const leaking: CallHandler = { handle: () => of([timetableRow]) };
    await expect(
      lastValueFrom(interceptor.intercept(ctx, leaking)),
    ).rejects.toBeInstanceOf(DomainException);
    const clean: CallHandler = {
      handle: () => of({ id: 'x', lesson_ref: 'lesson_0123456789' }),
    };
    await expect(
      lastValueFrom(interceptor.intercept(ctx, clean)),
    ).resolves.toEqual({
      id: 'x',
      lesson_ref: 'lesson_0123456789',
    });
  });

  it('FR-005: reports at most 20 paths and flags truncation', () => {
    const many = Object.fromEntries(
      Array.from({ length: 25 }, (_, i) => [
        `row${i}`,
        { join_url: `https://x.example.test/${i}` },
      ]),
    );
    const error = rejection(() => assertLmsVideoContract(many, 'lesson'));
    const details = error.details as {
      violations: unknown[];
      truncated: boolean;
    };
    expect(details.violations).toHaveLength(20);
    expect(details.truncated).toBe(true);
  });
});
