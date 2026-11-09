import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsQueryService } from './enrollments-query.service';

jest.mock('./enrollment-tenant-guard', () => ({
  assertEnrollmentTargetsInTenant: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./enrollment-capacity-guard', () => ({
  insertEnrollmentWithCapacity: jest
    .fn()
    .mockResolvedValue({ id: '11111111-1111-4111-8111-111111111111' }),
}));

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Repro for convergence module "audit", finding audit.service.ts:89 (cycle 1,
 * high, INV-SEC-010). The enrolment CREATE audit passes the literal 'system' as
 * userId (enrollments-mutations.service.ts:72). audit_logs.user_id is
 * `String? @db.Uuid` (schema.prisma:925), so Postgres cannot store 'system'; the
 * insert fails and logAwait swallows it. The actor must be a UUID or null.
 */
describe('REPRO enrollments-mutations.service.ts:72 - enrolment CREATE audit actor is not a uuid', () => {
  it('passes a uuid-or-null actor to the audit writer', async () => {
    const log = jest.fn();
    const module = await Test.createTestingModule({
      providers: [
        EnrollmentsMutationsService,
        { provide: PrismaService, useValue: {} },
        { provide: AuditService, useValue: { log } },
        {
          provide: EnrollmentsQueryService,
          useValue: {
            checkExistingForCreate: jest.fn().mockResolvedValue(null),
          },
        },
      ],
    }).compile();
    const service = module.get(EnrollmentsMutationsService);

    await service.create({
      student_id: '22222222-2222-4222-8222-222222222222',
      class_section_id: '33333333-3333-4333-8333-333333333333',
      grade_level_id: '44444444-4444-4444-8444-444444444444',
      academic_year_id: '55555555-5555-4555-8555-555555555555',
      tenant_id: '66666666-6666-4666-8666-666666666666',
    });

    expect(log).toHaveBeenCalledTimes(1);
    const actor = log.mock.calls[0][0].userId;
    expect(actor === null || UUID_RE.test(actor)).toBe(true);
  });
});
