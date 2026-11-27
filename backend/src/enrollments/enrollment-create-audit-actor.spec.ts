import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { EnrollmentsMutationsService } from './enrollments-mutations.service';
import { EnrollmentsQueryService } from './enrollments-query.service';
import { insertEnrollmentWithCapacity } from './enrollment-capacity-guard';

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
 * Regression for audit module, finding audit.service.ts:89 (cycle 1,
 * high, INV-SEC-010). The enrolment CREATE audit passes the literal 'system' as
 * userId (enrollments-mutations.service.ts:72). audit_logs.user_id is
 * `String? @db.Uuid` (schema.prisma:925), so Postgres cannot store 'system'; the
 * insert fails and logAwait swallows it. The actor must be a UUID or null.
 */
describe('enrollments-mutations.service.ts:72 - enrolment CREATE audit actor is a uuid or null', () => {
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

    // The CREATE audit row is written by insertEnrollmentWithCapacity (same
    // transaction as the insert); the service must hand it the audit writer and
    // an actor that is a uuid or null, never the literal 'system'.
    const [, , auditWriter, actor] = (insertEnrollmentWithCapacity as jest.Mock)
      .mock.calls[0];
    expect(auditWriter).toEqual({ log });
    expect(actor === null || UUID_RE.test(actor)).toBe(true);
  });
});
