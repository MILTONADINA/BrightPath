import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { assertCallerMayDeleteFile } from './file-delete-authz.helper';
import { double } from '../../test/support/test-double';

const TENANT = 't1';
const CALLER = 'caller';

type Role = { role: string; organization_id: string | null };

function prismaWith(opts: {
  caller: Role[];
  uploader?: Role[];
  studentSchool?: string | null;
}) {
  const findMany = jest
    .fn()
    .mockResolvedValueOnce(opts.caller)
    .mockResolvedValue(opts.uploader ?? []);
  const students = {
    findFirst: jest
      .fn()
      .mockResolvedValue(
        opts.studentSchool === undefined
          ? null
          : { organization_id: opts.studentSchool },
      ),
  };
  return double<PrismaService>({
    user_roles: { findMany },
    students,
  });
}

const file = (
  over: Partial<Parameters<typeof assertCallerMayDeleteFile>[4]>,
) => ({
  uploaded_by: 'someone-else',
  entity_type: null,
  entity_id: null,
  ...over,
});
const run = (p: PrismaService, f: ReturnType<typeof file>) =>
  assertCallerMayDeleteFile(p, TENANT, CALLER, 'f1', f);

describe('assertCallerMayDeleteFile', () => {
  it('lets a tenant-wide admin delete any unbound file', async () => {
    const p = prismaWith({
      caller: [{ role: 'admin', organization_id: null }],
    });
    await expect(run(p, file({}))).resolves.toBeUndefined();
  });

  it('refuses a school-A admin deleting a file uploaded by a school-B user (404)', async () => {
    const p = prismaWith({
      caller: [{ role: 'admin', organization_id: 'school-a' }],
      uploader: [{ role: 'teacher', organization_id: 'school-b' }],
    });
    await expect(run(p, file({}))).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
  });

  it('lets a school-A admin delete a file whose uploader works in school A', async () => {
    const p = prismaWith({
      caller: [{ role: 'admin', organization_id: 'school-a' }],
      uploader: [{ role: 'teacher', organization_id: 'school-a' }],
    });
    await expect(run(p, file({}))).resolves.toBeUndefined();
  });

  it('ignores the uploader student/parent rows: only staff rows name the file school', async () => {
    const p = prismaWith({
      caller: [{ role: 'admin', organization_id: 'school-a' }],
      uploader: [
        { role: 'teacher', organization_id: 'school-b' },
        { role: 'student', organization_id: 'school-a' },
        { role: 'parent', organization_id: 'school-a' },
      ],
    });
    await expect(run(p, file({}))).rejects.toMatchObject({
      code: ErrorCode.FILE_NOT_FOUND,
    });
  });

  it('judges a student-bound file by the student school, not the uploader', async () => {
    const other = prismaWith({
      caller: [{ role: 'admin', organization_id: 'school-a' }],
      studentSchool: 'school-b',
    });
    await expect(
      run(other, file({ entity_type: 'student', entity_id: 's1' })),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_NOT_FOUND });
  });

  it('lets a school-scoped admin delete their own upload', async () => {
    const p = prismaWith({
      caller: [{ role: 'admin', organization_id: 'school-a' }],
    });
    await expect(
      run(p, file({ uploaded_by: CALLER })),
    ).resolves.toBeUndefined();
  });

  it('refuses a file still attached to a record (409)', async () => {
    const p = prismaWith({
      caller: [{ role: 'admin', organization_id: null }],
    });
    await expect(
      run(p, file({ entity_type: 'course_material', entity_id: 'm1' })),
    ).rejects.toMatchObject({ code: ErrorCode.FILE_ALREADY_ATTACHED });
  });

  it('refuses a caller with no authorizing role row', async () => {
    const p = prismaWith({
      caller: [{ role: 'student', organization_id: null }],
    });
    await expect(run(p, file({}))).rejects.toThrow(ForbiddenException);
  });
});
