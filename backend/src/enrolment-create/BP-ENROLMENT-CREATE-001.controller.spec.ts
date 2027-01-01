import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { EnrolmentCreateController } from './enrolment-create.controller';
import { CreateEnrolmentMembershipDto } from './dto/create-enrolment-membership.dto';
import {
  ENROLMENT_MEMBERSHIP_PAGE_MAX,
  ListEnrolmentMembershipsQueryDto,
} from './dto/list-enrolment-memberships-query.dto';

// Row BP-ENROLMENT-CREATE-001 (controller seam: tenant and actor come from the JWT only).

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '44444444-4444-4444-8444-444444444444';

const body: CreateEnrolmentMembershipDto = {
  organization_id: '22222222-2222-4222-8222-222222222222',
  learner_id: '55555555-5555-4555-8555-555555555555',
  cohort_version_id: '66666666-6666-4666-8666-666666666666',
  effective_from: '2026-01-19',
  prerequisite_record_id: '88888888-8888-4888-8888-888888888888',
  intent_id: '99999999-9999-4999-8999-999999999999',
};

describe('BP-ENROLMENT-CREATE-001 controller', () => {
  const service = { create: jest.fn() };
  const controller = new EnrolmentCreateController(service as never);

  afterEach(() => jest.clearAllMocks());

  it('passes the JWT tenant and actor to the service, never values from the body', async () => {
    service.create.mockResolvedValue({ id: 'm-1' });
    const req = {
      user: { sub: ACTOR, tenant_id: TENANT },
    } as never;

    await controller.create(body, req);

    expect(service.create).toHaveBeenCalledWith(TENANT, ACTOR, body, null);
  });

  it('refuses a request with no tenant context before the service runs (fail closed)', () => {
    const req = { user: { sub: ACTOR } } as never;

    expect(() => controller.create(body, req)).toThrow(ForbiddenException);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('refuses a request with no actor before the service runs (fail closed)', () => {
    const req = {
      user: { tenant_id: TENANT },
    } as never;

    expect(() => controller.create(body, req)).toThrow(UnauthorizedException);
    expect(service.create).not.toHaveBeenCalled();
  });
});

describe('BP-ENROLMENT-CREATE-001 list page bound', () => {
  const issues = (limit: number) =>
    validate(
      plainToInstance(ListEnrolmentMembershipsQueryDto, {
        cohort_version_id: body.cohort_version_id,
        limit,
      }),
    );

  it('keeps the documented maximum and the enforced bound at 100', async () => {
    expect(ENROLMENT_MEMBERSHIP_PAGE_MAX).toBe(100);
    await expect(issues(100)).resolves.toEqual([]);
    await expect(issues(101)).resolves.toEqual([
      expect.objectContaining({
        property: 'limit',
        constraints: { max: expect.any(String) },
      }),
    ]);
  });
});
