import { DomainException, ErrorCode } from '../common/errors';
import { ACADEMIC_PUBLICATION_OPERATIONS as OPS } from '../common/capabilities/academic-publication.capabilities';
import { admitAcademicOperation } from './academic-publication-actor.helper';
import {
  assertStageEnabled,
  loadSignedAcademicPolicy,
} from './academic-publication-policy.helper';
import { AcademicPublicationAppealsController } from './academic-publication-appeals.controller';
import { AcademicPublicationBulkController } from './academic-publication-bulk.controller';
import { AcademicPublicationGradesController } from './academic-publication-grades.controller';
import { AcademicPublicationPublicationController } from './academic-publication-publication.controller';
import { AcademicPublicationReadsController } from './academic-publication-reads.controller';
import { AcademicPublicationReviewsController } from './academic-publication-reviews.controller';

jest.mock('./academic-publication-actor.helper');
jest.mock('./academic-publication-policy.helper');

const admit = admitAcademicOperation as jest.Mock;
const req = { user: { id: 'u1' } } as never;
const actor = { tenantId: 't1', userId: 'u1' };
const prisma = {} as never;
const svc = (...names: string[]) =>
  Object.fromEntries(
    names.map((n) => [n, jest.fn().mockResolvedValue({ ok: n })]),
  );

beforeEach(() => {
  jest.resetAllMocks();
  admit.mockResolvedValue(actor);
});

describe('academic publication controllers', () => {
  it('appeals: files and resolves after admission with the exact operation', async () => {
    const appeals = svc('file', 'resolve');
    const c = new AcademicPublicationAppealsController(
      prisma,
      appeals as never,
    );
    await expect(c.file(req, 'v1', { a: 1 } as never)).resolves.toEqual({
      ok: 'file',
    });
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_APPEAL_FILE);
    expect(appeals.file).toHaveBeenCalledWith(actor, 'v1', { a: 1 });
    await expect(c.resolve(req, 'a1', { b: 2 } as never)).resolves.toEqual({
      ok: 'resolve',
    });
    expect(admit).toHaveBeenLastCalledWith(
      prisma,
      req,
      OPS.GRADE_APPEAL_RESOLVE,
    );
    expect(appeals.resolve).toHaveBeenCalledWith(actor, 'a1', { b: 2 });
  });

  it('appeals: denial from admission stops before the service', async () => {
    const appeals = svc('file');
    admit.mockRejectedValue(new Error('denied'));
    const c = new AcademicPublicationAppealsController(
      prisma,
      appeals as never,
    );
    await expect(c.file(req, 'v1', {} as never)).rejects.toThrow('denied');
    expect(appeals.file).not.toHaveBeenCalled();
  });

  it('grades: saves drafts and submits cohorts', async () => {
    const drafts = svc('saveDraft');
    const subs = svc('submit');
    const c = new AcademicPublicationGradesController(
      prisma,
      drafts as never,
      subs as never,
    );
    await c.saveDraft(req, 'as1', 'l1', { g: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_DRAFT_SAVE);
    expect(drafts.saveDraft).toHaveBeenCalledWith(actor, 'as1', 'l1', { g: 1 });
    await c.submit(req, { s: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_SUBMIT);
    expect(subs.submit).toHaveBeenCalledWith(actor, { s: 1 });
  });

  it('publication: publish, correct, withdraw route to the right services', async () => {
    const pubs = svc('publish', 'withdraw');
    const corr = svc('correct');
    const c = new AcademicPublicationPublicationController(
      prisma,
      pubs as never,
      corr as never,
    );
    await c.publish(req, 'v1', { p: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_PUBLISH);
    expect(pubs.publish).toHaveBeenCalledWith(actor, 'v1', { p: 1 });
    await c.correct(req, 'v1', { c: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_CORRECT);
    expect(corr.correct).toHaveBeenCalledWith(actor, 'v1', { c: 1 });
    await c.withdraw(req, 'v1', { w: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_WITHDRAW);
    expect(pubs.withdraw).toHaveBeenCalledWith(actor, 'v1', { w: 1 });
  });

  it('reads: review queue, published and history', async () => {
    const reads = svc('listPublished', 'history');
    const queue = svc('list');
    const c = new AcademicPublicationReadsController(
      prisma,
      reads as never,
      queue as never,
    );
    await c.listReviewQueue(req, { q: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(
      prisma,
      req,
      OPS.GRADE_REVIEW_QUEUE_READ,
    );
    expect(queue.list).toHaveBeenCalledWith(actor, { q: 1 });
    await c.listPublished(req, { q: 2 } as never);
    expect(admit).toHaveBeenLastCalledWith(
      prisma,
      req,
      OPS.GRADE_PUBLISHED_READ,
    );
    expect(reads.listPublished).toHaveBeenCalledWith(actor, { q: 2 });
    await c.history(req, 'l1', { q: 3 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_HISTORY_READ);
    expect(reads.history).toHaveBeenCalledWith(actor, 'l1', { q: 3 });
  });

  it('reviews: moderate and decide', async () => {
    const reviews = svc('moderate', 'decide');
    const c = new AcademicPublicationReviewsController(
      prisma,
      reviews as never,
    );
    await c.moderate(req, 'v1', { m: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_MODERATE);
    expect(reviews.moderate).toHaveBeenCalledWith(actor, 'v1', { m: 1 });
    await c.decide(req, 'v1', { d: 1 } as never);
    expect(admit).toHaveBeenLastCalledWith(prisma, req, OPS.GRADE_DECIDE);
    expect(reviews.decide).toHaveBeenCalledWith(actor, 'v1', { d: 1 });
  });

  describe('bulk', () => {
    it('previews and confirms through the bulk draft service', async () => {
      const bulk = svc('preview', 'confirm');
      const c = new AcademicPublicationBulkController(prisma, bulk as never);
      await c.preview(req, 'as1', { p: 1 } as never);
      expect(admit).toHaveBeenLastCalledWith(
        prisma,
        req,
        OPS.GRADE_BULK_DRAFT_PREVIEW,
      );
      expect(bulk.preview).toHaveBeenCalledWith(actor, 'as1', { p: 1 });
      await c.confirm(req, 'as1', { c: 1 } as never);
      expect(admit).toHaveBeenLastCalledWith(
        prisma,
        req,
        OPS.GRADE_BULK_DRAFT_CONFIRM,
      );
      expect(bulk.confirm).toHaveBeenCalledWith(actor, 'as1', { c: 1 });
    });

    it('bulk mark is disabled even when the stage is enabled', async () => {
      (loadSignedAcademicPolicy as jest.Mock).mockResolvedValue({
        bulkAttendanceEnabled: true,
      });
      const c = new AcademicPublicationBulkController(prisma, {} as never);
      await expect(c.bulkMark(req, 's1', {} as never)).rejects.toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect(admit).toHaveBeenLastCalledWith(
        prisma,
        req,
        OPS.ATTENDANCE_BULK_MARK,
      );
      expect(assertStageEnabled).toHaveBeenCalledWith(true, 'bulk attendance');
    });

    it('bulk mark surfaces the stage gate denial first', async () => {
      (loadSignedAcademicPolicy as jest.Mock).mockResolvedValue({
        bulkAttendanceEnabled: false,
      });
      (assertStageEnabled as jest.Mock).mockImplementation(() => {
        throw new DomainException(
          ErrorCode.RELEASE_OPERATION_DISABLED,
          'stage off',
        );
      });
      const c = new AcademicPublicationBulkController(prisma, {} as never);
      await expect(c.bulkMark(req, 's1', {} as never)).rejects.toThrow(
        'stage off',
      );
    });
  });
});
