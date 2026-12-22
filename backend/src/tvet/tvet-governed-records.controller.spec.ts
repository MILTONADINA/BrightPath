import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import type { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import {
  TvetAssessorQualificationRequestDto,
  TvetGovernedQueryDto,
  TvetGovernedReviewDto,
  TvetPlacementRecordRequestDto,
} from './dto/tvet-governed-records.dto';
import { TvetAssessorQualificationController } from './tvet-assessor-qualification.controller';
import { TvetPlacementRecordController } from './tvet-placement-record.controller';

const ID = '20000000-0000-4000-8000-000000000001';
const request = {
  user: {
    sub: 'user-1',
    tenant_id: 'tenant-1',
    roles: ['admin'],
    organizationScope: { tenantWide: true, organizationIds: [] },
  },
} as unknown as AuthenticatedRequest;
const base = {
  intent_id: ID,
  organization_id: ID,
  reason: 'Certificate seen',
  evidence_ref: 'evidence-1',
  effective_from: '2026-01-01T00:00:00Z',
};

describe('J161 and J085 governed record routes (FR-022, feature 92 FR-018)', () => {
  const service = {
    submit: jest.fn().mockResolvedValue({ id: ID, request_digest: 'd' }),
    review: jest.fn().mockResolvedValue({ id: ID, request_digest: 'd' }),
    requests: jest.fn().mockResolvedValue({
      data: [{ id: ID, request_digest: 'd' }],
      next_cursor: null,
    }),
  };
  const qualification = new TvetAssessorQualificationController(
    service as unknown as TvetGovernedProducersService,
  );
  const placement = new TvetPlacementRecordController(
    service as unknown as TvetGovernedProducersService,
  );
  const environment = { ...process.env };
  beforeEach(() => jest.clearAllMocks());
  afterEach(() => {
    process.env = { ...environment };
  });

  it.each([
    [TvetAssessorQualificationController, 'submit'],
    [TvetAssessorQualificationController, 'list'],
    [TvetAssessorQualificationController, 'review'],
    [TvetPlacementRecordController, 'submit'],
    [TvetPlacementRecordController, 'list'],
    [TvetPlacementRecordController, 'review'],
  ])('AC5: %p %s is refused in a release runtime', (controller, method) => {
    process.env.NODE_ENV = 'production';
    const guard = new ReleaseAdmissionGuard(new Reflector());
    const context = {
      getHandler: () =>
        Object.getOwnPropertyDescriptor(controller.prototype, method)?.value,
      getClass: () => controller,
    } as unknown as ExecutionContext;
    expect(() => guard.canActivate(context)).toThrow();
  });

  it('AC2: the author and tenant come from the principal, and no value is defaulted', async () => {
    const answer = await qualification.submit(
      {
        ...base,
        action: 'grant',
        staff_id: ID,
        unit_key: 'unit-1',
        external: false,
      },
      request,
    );
    expect(service.submit).toHaveBeenCalledWith(
      'tenant-1',
      ID,
      {
        family: 'competency_assessor_qualifications',
        input: {
          intentId: ID,
          authorId: 'user-1',
          reason: 'Certificate seen',
          evidenceRef: 'evidence-1',
          effectiveFrom: new Date('2026-01-01T00:00:00Z'),
          effectiveUntil: null,
          action: 'grant',
          staffId: ID,
          ruleVersionId: null,
          unitKey: 'unit-1',
          external: false,
        },
      },
      expect.objectContaining({ userId: 'user-1' }),
    );
    expect(answer).not.toHaveProperty('request_digest');

    await qualification.submit(
      { ...base, action: 'withdraw', qualification_id: ID },
      request,
    );
    expect(service.submit.mock.calls[1][2].input).toEqual(
      expect.objectContaining({ action: 'withdraw', qualificationId: ID }),
    );

    await placement.submit(
      {
        ...base,
        effective_until: '2027-01-01T00:00:00Z',
        attachment_id: ID,
        partner_id: ID,
        base_version: 0,
        withdrawn: false,
      },
      request,
    );
    expect(service.submit.mock.calls[2][2]).toEqual({
      family: 'placement_records',
      input: expect.objectContaining({
        attachmentId: ID,
        partnerId: ID,
        baseVersion: 0,
        withdrawn: false,
        effectiveUntil: new Date('2027-01-01T00:00:00Z'),
      }),
    });
  });

  it('AC2/AC5: review and list are bound to the route family and strip digests', async () => {
    const review = {
      intent_id: ID,
      organization_id: ID,
      decision: 'approve' as const,
      reason: 'Checked',
      evidence_ref: 'evidence-2',
    };
    for (const [controller, family] of [
      [qualification, 'competency_assessor_qualifications'],
      [placement, 'placement_records'],
    ] as const) {
      expect(await controller.review(ID, review, request)).toEqual({ id: ID });
      expect(service.review).toHaveBeenLastCalledWith(
        'tenant-1',
        ID,
        {
          intentId: ID,
          submissionId: ID,
          decision: 'approve',
          reason: 'Checked',
          evidenceRef: 'evidence-2',
        },
        expect.objectContaining({ userId: 'user-1' }),
        family,
      );
      expect(
        await controller.list({ organization_id: ID, own: 'true' }, request),
      ).toEqual({ data: [{ id: ID }], next_cursor: null });
      expect(service.requests).toHaveBeenLastCalledWith(
        'tenant-1',
        ID,
        family,
        { afterId: undefined, limit: undefined, own: true },
        expect.objectContaining({ userId: 'user-1' }),
      );
    }
  });

  it.each([
    [TvetGovernedQueryDto, { organization_id: ID, limit: '101' }, 'limit'],
    [TvetGovernedReviewDto, { ...base, decision: 'maybe' }, 'decision'],
    [
      TvetAssessorQualificationRequestDto,
      { ...base, action: 'grant', staff_id: ID, unit_key: 'u' },
      'external',
    ],
    [
      TvetAssessorQualificationRequestDto,
      { ...base, action: 'withdraw' },
      'qualification_id',
    ],
    [
      TvetPlacementRecordRequestDto,
      { ...base, attachment_id: ID, partner_id: ID, withdrawn: false },
      'base_version',
    ],
  ])('AC5: %p refuses %p on %s', async (dto, body, property) => {
    const errors = await validate(
      plainToInstance(dto as never, body) as object,
    );
    expect(errors.map((error) => error.property)).toContain(property);
  });
});
