import { ErrorCode } from '../common/errors/error-codes';
import { inquiryVisible } from './tertiary-admission-rules.helper';
import { tertiaryClock } from './tertiary-db.helper';
import { TertiaryProgrammeService } from './tertiary-programme.service';
import {
  FOREIGN_SCHOOL,
  SCHOOL,
  SIBLING_SCHOOL,
  actorFor,
  makeWorld,
} from './tertiary.spec-helper';

const NOW = new Date('2026-06-15T10:00:00Z');

describe('FR-005 / US-84.4 BP-BLUEPRINT-0546-INQUIRY-001: audience-scoped programme inquiry', () => {
  beforeEach(() => jest.spyOn(tertiaryClock, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  function setup() {
    const w = makeWorld();
    const service = new TertiaryProgrammeService(w.prisma, w.audit as never);
    return { w, service };
  }

  it('FR-005: inquiryVisible is half-open and requires published + exact audience', () => {
    const open = {
      status: 'published',
      audience: 'a',
      published_from: new Date('2026-06-15T10:00:00Z'),
      published_to: new Date('2026-06-16T10:00:00Z'),
    };
    expect(inquiryVisible(open, 'a', NOW)).toBe(true);
    expect(inquiryVisible(open, 'b', NOW)).toBe(false);
    expect(inquiryVisible({ ...open, status: 'withdrawn' }, 'a', NOW)).toBe(
      false,
    );
    expect(inquiryVisible(open, 'a', new Date('2026-06-15T09:59:59Z'))).toBe(
      false,
    );
    // The end instant itself is already expired (half-open).
    expect(inquiryVisible(open, 'a', new Date('2026-06-16T10:00:00Z'))).toBe(
      false,
    );
    expect(
      inquiryVisible(
        { ...open, published_to: null },
        'a',
        new Date('2030-01-01T00:00:00Z'),
      ),
    ).toBe(true);
  });

  it('US-84.4: the intended audience reads the published offering; unpublished, expired, future and wrong-audience offerings are absent', async () => {
    const { w, service } = setup();
    const live = w.seedOffering({ audience: 'cohort-a', title: 'Live' });
    w.seedOffering({
      audience: 'cohort-a',
      status: 'withdrawn',
      title: 'Withdrawn',
    });
    w.seedOffering({
      audience: 'cohort-a',
      published_to: new Date('2026-06-01T00:00:00Z'),
      title: 'Expired',
    });
    w.seedOffering({
      audience: 'cohort-a',
      published_from: new Date('2026-07-01T00:00:00Z'),
      title: 'Future',
    });
    w.seedOffering({ audience: 'cohort-b', title: 'Other audience' });
    w.db.seed('tertiary_programme_offerings', {
      tenant_id: w.ctx.tenantId,
      organization_id: SIBLING_SCHOOL,
      programme_ref: 'X',
      title: 'Sibling school',
      audience: 'cohort-a',
      status: 'published',
      published_from: new Date('2026-01-01T00:00:00Z'),
      published_to: null,
      published_by: w.ctx.actorId,
      intent_id: 'intent-sibling',
    });

    const page = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-a',
    });
    expect(page.data.map((o) => o.id)).toEqual([live.id]);
    const wrong = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-z',
    });
    expect(wrong.data).toEqual([]);
  });

  it('FR-005: the inquiry view carries minimum fields only and creates no application, membership or audit write', async () => {
    const { w, service } = setup();
    w.seedOffering({});
    const before = w.db.auditCalls.length;
    const page = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-a',
    });
    expect(Object.keys(page.data[0]).sort()).toEqual([
      'id',
      'programme_ref',
      'published_from',
      'published_to',
      'title',
    ]);
    expect(w.db.rows('tertiary_admission_cases')).toHaveLength(0);
    expect(w.db.rows('tertiary_enrolments')).toHaveLength(0);
    expect(w.db.auditCalls.length).toBe(before);
  });

  it('FR-005: a wrong-school or foreign-tenant request is refused with the same opaque not-found', async () => {
    const { w, service } = setup();
    w.seedOffering({});
    for (const [actor, school] of [
      [actorFor([SCHOOL]), SIBLING_SCHOOL],
      [actorFor([], true), FOREIGN_SCHOOL],
    ] as const) {
      await expect(
        service.inquire(actor, {
          organization_id: school,
          audience: 'cohort-a',
        }),
      ).rejects.toMatchObject({
        response: { code: ErrorCode.TERTIARY_NOT_FOUND },
      });
    }
  });

  it('FR-005: publishing is idempotent by intent, refuses a changed replay and withdrawal hides the offering', async () => {
    const { w, service } = setup();
    const dto = {
      organization_id: SCHOOL,
      programme_ref: 'PROG-9',
      title: 'Nine',
      audience: 'cohort-a',
      published_from: new Date('2026-01-01T00:00:00Z'),
      intent_id: 'intent-offering-publish-1',
    };
    const first = await service.publish(w.actor, dto);
    expect(first.replayed).toBe(false);
    expect((await service.publish(w.actor, dto)).id).toBe(first.id);
    await expect(
      service.publish(w.actor, { ...dto, title: 'Changed' }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      },
    });
    expect(w.db.rows('tertiary_programme_offerings')).toHaveLength(1);

    const visible = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-a',
    });
    expect(visible.data).toHaveLength(1);
    await service.withdraw(w.actor, first.id, {
      organization_id: SCHOOL,
      intent_id: 'intent-offering-withdraw-1',
    });
    const hidden = await service.inquire(w.actor, {
      organization_id: SCHOOL,
      audience: 'cohort-a',
    });
    expect(hidden.data).toEqual([]);
    await expect(
      service.withdraw(w.actor, first.id, {
        organization_id: SIBLING_SCHOOL,
        intent_id: 'intent-offering-withdraw-2',
      }),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TERTIARY_NOT_FOUND },
    });
  });
});
