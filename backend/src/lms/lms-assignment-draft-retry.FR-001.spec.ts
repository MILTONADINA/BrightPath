import type { PrismaService } from '../prisma/prisma.service';
import { isProvenNoEffect } from '../common/errors/proven-no-effect-conflict.exception';
import { createLmsAssignmentDraft } from './lms-assignment-create.helper';
import { updateLmsAssignmentDraft } from './lms-assignment-update.helper';

/** Feature 65 FR-001: a refusal before the first write frees the request key; a failed write does not. */
const OFFERING = '11111111-1111-4111-8111-111111111111';
const dto = { course_offering_id: OFFERING, title: 'Essay', description: 'D' };
const rows = [
  {
    role: 'school_admin',
    organization_id: null,
  },
] as never;

function store(offering: { id: string } | null) {
  return {
    course_offerings: { findFirst: jest.fn().mockResolvedValue(offering) },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'school_admin', organization_id: null }]),
    },
    lms_assignments: {
      create: jest.fn().mockRejectedValue(new Error('connection lost')),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
}
const caught = (work: Promise<unknown>) =>
  work.then(
    () => {
      throw new Error('expected a refusal');
    },
    (error: unknown) => error,
  );
const create = (db: ReturnType<typeof store>, body: object) =>
  caught(
    createLmsAssignmentDraft(
      db as unknown as PrismaService,
      't1',
      'u1',
      body as never,
      rows,
    ),
  );
const row = {
  id: 'a1',
  created_by: 'u1',
  course_id: null,
  course_offering_id: OFFERING,
  subject_id: null,
  class_id: null,
  anchor_kind: 'course_offering',
  lifecycle_state: 'draft',
  assignment_version: 2,
};
const update = (db: ReturnType<typeof store>, body: object) =>
  caught(
    updateLmsAssignmentDraft(
      db as unknown as PrismaService,
      't1',
      'u1',
      row,
      body as never,
      rows,
    ),
  );

describe('BPB-LMS-ASSIGNMENT-MODEL FR-001 retry of a refused draft', () => {
  it('FR-001 an anchor that does not fit or is not found frees the key and writes nothing', async () => {
    const db = store(null);
    for (const body of [dto, { ...dto, class_id: OFFERING }])
      expect(isProvenNoEffect(await create(db, body))).toBe(true);
    expect(db.lms_assignments.create).not.toHaveBeenCalled();
  });

  it('FR-001 a write whose outcome is unknown keeps the key', async () => {
    const db = store({ id: OFFERING });
    expect(isProvenNoEffect(await create(db, dto))).toBe(false);
    expect(db.lms_assignments.create).toHaveBeenCalledTimes(1);
  });

  it('FR-002 a stale edit frees the key; an edit whose row cannot be read back keeps it', async () => {
    const db = store({ id: OFFERING });
    const stale = await update(db, { title: 'x', base_version: 1 });
    expect(stale).toMatchObject({ code: 'ASSIGNMENT_VERSION_CONFLICT' });
    expect(isProvenNoEffect(stale)).toBe(true);
    expect(db.lms_assignments.updateMany).not.toHaveBeenCalled();
    expect(
      isProvenNoEffect(await update(db, { title: 'x', base_version: 2 })),
    ).toBe(true);
    db.lms_assignments.updateMany.mockResolvedValue({ count: 1 });
    expect(
      isProvenNoEffect(await update(db, { title: 'x', base_version: 2 })),
    ).toBe(false);
  });
});
