import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { SCHOOL_GRANT_DOOR_KEY } from '../auth/role-grants/school-grant-door.helper';
import { ROLES_KEY } from '../auth/roles.decorator';
import { makeTvetPrisma } from './competency/tvet-competency-prisma-mock.spec-helper';
import { TvetGovernedProducersService } from './competency/tvet-governed-producers.service';
import type { ProducerSubmissionRow } from './competency/tvet-producer-submission.types';
import {
  listGovernedRequests,
  reviewGovernedRequest,
  submitPlacementRecordRequest,
} from './competency/tvet-governed-records-controller.helper';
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
} as AuthenticatedRequest;
const base = {
  intent_id: ID,
  organization_id: ID,
  reason: 'Certificate seen',
  evidence_ref: 'evidence-1',
  effective_from: '2026-01-01T00:00:00Z',
};

describe('J161 and J085 governed record routes (FR-022, feature 92 FR-018)', () => {
  const real = new TvetGovernedProducersService(makeTvetPrisma());
  const row: ProducerSubmissionRow = {
    id: ID,
    family: 'placement_records',
    author_id: ID,
    payload: {},
    request_digest: 'd',
    decision: null,
    review_id: null,
  };
  const service = {
    submit: jest.spyOn(real, 'submit'),
    review: jest.spyOn(real, 'review'),
    requests: jest.spyOn(real, 'requests'),
  };
  const qualification = new TvetAssessorQualificationController(real);
  const environment = { ...process.env };
  beforeEach(() => {
    jest.clearAllMocks();
    service.submit.mockResolvedValue(row);
    service.review.mockResolvedValue({
      id: ID,
      submission_id: ID,
      decision: 'approve',
      request_digest: 'd',
    });
    service.requests.mockResolvedValue({ data: [row], next_cursor: null });
  });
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
    const handler = Object.getOwnPropertyDescriptor(
      controller.prototype,
      method,
    )?.value as () => void;
    const context = new ExecutionContextHost([], controller, handler);
    expect(() => guard.canActivate(context)).toThrow();
  });

  it('FR-020: a placement draft opens by the stored grant, not by a role', () => {
    const handler = Object.getOwnPropertyDescriptor(
      TvetPlacementRecordController.prototype,
      'submit',
    )?.value as () => void;
    expect(new Reflector().get(ROLES_KEY, handler)).toBeUndefined();
    expect(new Reflector().get(SCHOOL_GRANT_DOOR_KEY, handler)).toBe(
      'placement.record.draft',
    );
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

    await submitPlacementRecordRequest(
      real,
      request,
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
    // FR-020: the placement routes add their own live reads; what they hand to
    // the shared producer is proved here, their authority in the journey test.
    for (const [controller, family] of [
      [qualification, 'competency_assessor_qualifications'],
      [
        {
          review: (id: string, dto: typeof review) =>
            reviewGovernedRequest(real, request, 'placement_records', id, dto),
          list: (query: TvetGovernedQueryDto) =>
            listGovernedRequests(real, request, 'placement_records', query),
        },
        'placement_records',
      ],
    ] as const) {
      expect(await controller.review(ID, review, request)).toEqual({
        id: ID,
        submission_id: ID,
        decision: 'approve',
      });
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
      ).toEqual({
        data: [expect.not.objectContaining({ request_digest: 'd' })],
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
      });
      expect(service.requests).toHaveBeenLastCalledWith(
        'tenant-1',
        ID,
        family,
        { afterId: undefined, limit: undefined, own: true },
        expect.objectContaining({ userId: 'user-1' }),
      );
    }
  });

  it.each<[new () => object, object, string]>([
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
    const errors = await validate(plainToInstance<object, object>(dto, body));

    expect(errors.map((error) => error.property)).toContain(property);
  });
});
