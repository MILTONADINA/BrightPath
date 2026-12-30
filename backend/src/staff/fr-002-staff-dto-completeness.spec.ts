import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { CreateStaffDto } from './dto/create-staff.dto';
import { UpdateStaffDto } from './dto/update-staff.dto';
import {
  findStaffDirectoryPage,
  STAFF_DIRECTORY_MAX_PAGE_SIZE,
} from './staff-directory-select';
import { updateActiveStaffAtomically } from './staff-atomic-update.helper';
import { updateStaffRecord } from './staff-update.helper';

/**
 * Feature 17 FR-002 (BP-GLOBAL-AC-002) for the live /staff module: bounded
 * lengths, closed vocabularies and whitelist/forbidNonWhitelisted behaviour;
 * invalid, oversized or malicious input is rejected with no partial effect and
 * no sensitive leakage; the list endpoint is capped at 100 with declared
 * completeness.
 */

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const valid = {
  fullName: 'Jane Doe',
  email: 'jane@school.example',
  role: 'teacher',
};

async function rejects(metatype: unknown, body: Record<string, unknown>) {
  await expect(
    pipe.transform(body, { type: 'body', metatype: metatype as never }),
  ).rejects.toBeInstanceOf(BadRequestException);
}

describe('FR-002 staff DTO completeness and list completeness', () => {
  it('rejects an unknown property (forbidNonWhitelisted)', async () => {
    await rejects(CreateStaffDto, { ...valid, isAdmin: true });
    await rejects(UpdateStaffDto, { role: 'admin' });
  });

  it('rejects an oversized name', async () => {
    await rejects(CreateStaffDto, { ...valid, fullName: 'x'.repeat(256) });
  });

  it('rejects a malformed work email', async () => {
    await rejects(CreateStaffDto, { ...valid, email: 'not-an-email' });
  });

  it('rejects a role outside the closed staff vocabulary', async () => {
    await rejects(CreateStaffDto, { ...valid, role: 'super_admin' });
  });

  it('rejects a malformed school assignment id', async () => {
    await rejects(CreateStaffDto, { ...valid, organizationId: 'org-1' });
  });

  it('caps GET /staff at 100 and declares completeness', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValue(new Array(100).fill({ id: 's' }));
    const count = jest.fn().mockResolvedValue(250);
    const result = await findStaffDirectoryPage(
      { staff: { findMany, count } } as never,
      { tenantId: 't-1', page: 1, limit: 5000 },
    );
    expect(findMany.mock.calls[0][0].take).toBe(STAFF_DIRECTORY_MAX_PAGE_SIZE);
    expect(result.meta).toEqual({
      total: 250,
      page: 1,
      limit: 100,
      hasMore: true,
      complete: false,
    });
  });

  it('declares the last page complete', async () => {
    const findMany = jest.fn().mockResolvedValue([{ id: 's' }]);
    const count = jest.fn().mockResolvedValue(101);
    const result = await findStaffDirectoryPage(
      { staff: { findMany, count } } as never,
      { tenantId: 't-1', page: 2, limit: 100 },
    );
    expect(result.meta.hasMore).toBe(false);
    expect(result.meta.complete).toBe(true);
  });

  it('normalizes a non-positive page and limit instead of an unbounded read', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    await findStaffDirectoryPage({ staff: { findMany, count } } as never, {
      tenantId: 't-1',
      page: -3,
      limit: 0,
    });
    expect(findMany.mock.calls[0][0]).toMatchObject({ take: 50, skip: 0 });
  });

  it('a rejected PATCH has no partial effect', () => {
    const $transaction = jest.fn();
    expect(() =>
      updateStaffRecord({ $transaction } as never, 's-1', 't-1', {
        designation: 'Head',
        salary: '1.00',
      } as never),
    ).toThrow();
    expect($transaction).not.toHaveBeenCalled();
  });

  it('PATCH writes its audit fact in the same transaction with opaque ids only', async () => {
    const updateManyAndReturn = jest
      .fn()
      .mockResolvedValue([{ id: 's-1', organization_id: 'org-1' }]);
    const create = jest.fn().mockResolvedValue({});
    const tx = { staff: { updateManyAndReturn }, audit_logs: { create } };
    const $transaction = jest.fn((fn) => fn(tx));
    await updateActiveStaffAtomically(
      { $transaction } as never,
      's-1',
      't-1',
      { tenantWide: false, organizationIds: ['org-1'] },
      { updated_at: new Date(), designation: 'Head of Science' } as never,
      'actor-1',
    );
    expect($transaction).toHaveBeenCalledTimes(1);
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't-1',
      user_id: 'actor-1',
      action: 'UPDATE',
      resource_type: 'staff',
      resource_id: 's-1',
      school_id: 'org-1',
      changes: { operation: 'staff.update', changed_fields: ['designation'] },
    });
    expect(JSON.stringify(data)).not.toContain('Head of Science');
  });

  it('rolls the update back when the audit fact cannot be written', async () => {
    const tx = {
      staff: {
        updateManyAndReturn: jest
          .fn()
          .mockResolvedValue([{ id: 's-1', organization_id: 'o' }]),
      },
      audit_logs: {
        create: jest.fn().mockRejectedValue(new Error('audit down')),
      },
    };
    await expect(
      updateActiveStaffAtomically(
        { $transaction: jest.fn((fn) => fn(tx)) } as never,
        's-1',
        't-1',
        { tenantWide: true, organizationIds: [] },
        { updated_at: new Date() },
      ),
    ).rejects.toThrow('audit down');
  });
});
