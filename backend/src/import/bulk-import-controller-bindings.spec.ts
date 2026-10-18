import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { BulkImportController } from './bulk-import.controller';
import type { BulkImportJobService } from './bulk-import-job.service';
import type { CreateBulkImportJobDto } from './dto/bulk-import.dto';

describe('bulk import authenticated route bindings (INV-CONC-036)', () => {
  const scope = { tenantWide: false, organizationIds: ['school-a'] };
  const request = {
    tenantId: 'tenant-a',
    user: { sub: 'actor-a' },
    organizationScope: scope,
  } as RoleScopedRequest;
  const dto: CreateBulkImportJobDto = {
    entityType: 'students',
    organizationId: 'school-a',
    rows: [{ firstName: 'Student' }],
    idempotencyKey: 'upload-intent-001',
  };
  const params = { jobId: 'job-a' };
  const query = { page: 3, limit: 17 };
  const service = {
    organizations: jest.fn(),
    validate: jest.fn(),
    create: jest.fn(),
    get: jest.fn(),
    errors: jest.fn(),
    cancel: jest.fn(),
    retry: jest.fn(),
  };
  const controller = new BulkImportController(
    service as unknown as BulkImportJobService,
  );
  const cases = [
    {
      name: 'organizations',
      invoke: (req: RoleScopedRequest) => controller.organizations(req),
      expected: ['tenant-a', scope],
    },
    {
      name: 'validate',
      invoke: (req: RoleScopedRequest) => controller.validate(dto, req),
      expected: [dto, 'tenant-a', 'actor-a', scope],
    },
    {
      name: 'create',
      invoke: (req: RoleScopedRequest) => controller.create(dto, req),
      expected: [dto, 'tenant-a', 'actor-a', scope],
    },
    ...(['get', 'cancel', 'retry'] as const).map((name) => ({
      name,
      invoke: (req: RoleScopedRequest) => controller[name](params, req),
      expected: ['job-a', 'tenant-a', 'actor-a', scope],
    })),
    {
      name: 'errors',
      invoke: (req: RoleScopedRequest) => controller.errors(params, query, req),
      expected: ['job-a', 'tenant-a', 'actor-a', scope, 3, 17],
    },
  ];

  beforeEach(() => jest.resetAllMocks());

  it.each(cases)(
    '$name forwards exact authenticated scope and returns the service result',
    async ({ name, invoke, expected }) => {
      const result = { proof: name };
      service[name as keyof typeof service].mockResolvedValue(result);
      await expect(invoke(request)).resolves.toBe(result);
      expect(service[name as keyof typeof service]).toHaveBeenCalledTimes(1);
      expect(service[name as keyof typeof service]).toHaveBeenCalledWith(
        ...expected,
      );
    },
  );

  it.each(cases)(
    '$name rejects a missing tenant before invoking the service',
    ({ invoke }) => {
      expect(() => invoke({ ...request, tenantId: undefined })).toThrow(
        ForbiddenException,
      );
      for (const method of Object.values(service))
        expect(method).not.toHaveBeenCalled();
    },
  );

  it.each(cases)(
    '$name rejects missing organization authority before invoking the service',
    ({ invoke }) => {
      expect(() =>
        invoke({ ...request, organizationScope: undefined }),
      ).toThrow(ForbiddenException);
      for (const method of Object.values(service))
        expect(method).not.toHaveBeenCalled();
    },
  );
});
