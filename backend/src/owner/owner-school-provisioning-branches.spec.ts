import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  archiveOwnerSchool,
  createOwnerSchool,
  findOwnerSchoolProvisioning,
  inviteOwnerSchoolPrincipal,
  requireSchoolOperationKey,
  schoolProvisioningIds,
  updateOwnerSchool,
} from './owner-school-provisioning.helper';

jest.mock('../common/organization-tenant-guard', () => ({
  assertOrganizationInTenant: jest.fn().mockResolvedValue(undefined),
}));
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';

const KEY = 'school.operation.fixture';
const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A prisma whose $transaction runs the callback against the same fake. */
function fake(over: Record<string, unknown> = {}) {
  const p: Record<string, any> = {
    country_presets: { findUnique: jest.fn().mockResolvedValue({ id: 'KE' }) },
    organizations: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'leaf' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    schools: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: 'school' }),
      update: jest.fn().mockResolvedValue({ id: 'school' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    ...over,
  };
  p.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(p));
  return p;
}

describe('requireSchoolOperationKey / schoolProvisioningIds', () => {
  it('rejects non-strings, short keys and unsafe characters', () => {
    for (const bad of [
      undefined,
      42,
      'short',
      'has space in the key 123456',
      '-leadingdash0123456789',
    ]) {
      expect(() => requireSchoolOperationKey(bad)).toThrow(BadRequestException);
    }
  });
  it('trims a valid key', () => {
    expect(requireSchoolOperationKey(`  ${KEY}  `)).toBe(KEY);
  });
  it('derives deterministic uuid-shaped ids bound to tenant, parent and key', () => {
    const a = schoolProvisioningIds('t1', 'g1', KEY);
    expect(a).toEqual(schoolProvisioningIds('t1', 'g1', KEY));
    expect(a.organizationId).toMatch(UUID);
    expect(a.schoolId).toMatch(UUID);
    expect(a.organizationId).not.toBe(a.schoolId);
    expect(schoolProvisioningIds('t2', 'g1', KEY)).not.toEqual(a);
  });
});

describe('createOwnerSchool', () => {
  const group = { id: 'g1', type: 'group', parent_organization_id: null };

  it('rejects an invalid key before touching the database', async () => {
    const p = fake();
    await expect(
      createOwnerSchool(p, 'g1', 't1', { name: 'S' }, 'u1', 'bad'),
    ).rejects.toThrow(BadRequestException);
    expect(assertOrganizationInTenant).not.toHaveBeenCalled();
  });

  it('404s an unknown country preset', async () => {
    const p = fake({
      country_presets: { findUnique: jest.fn().mockResolvedValue(null) },
    });
    await expect(
      createOwnerSchool(p, 'g1', 't1', { name: 'S', country: 'ZZ' }, 'u1', KEY),
    ).rejects.toThrow(NotFoundException);
    expect(p.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a parent that is not an active group root of this tenant', async () => {
    const p = fake();
    p.organizations.findFirst.mockResolvedValue(null);
    await expect(
      createOwnerSchool(p, 'g1', 't1', { name: 'S' }, 'u1', KEY),
    ).rejects.toThrow('active group root');
    expect(p.organizations.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'g1',
      tenant_id: 't1',
      type: 'group',
      parent_organization_id: null,
      is_active: true,
    });
    expect(p.schools.create).not.toHaveBeenCalled();
  });

  it('creates the leaf and profile with deterministic ids and the default type', async () => {
    const p = fake();
    p.organizations.findFirst.mockResolvedValue(group);
    await createOwnerSchool(p, 'g1', 't1', { name: 'S' }, 'u1', KEY);
    const ids = schoolProvisioningIds('t1', 'g1', KEY);
    expect(p.organizations.create.mock.calls[0][0].data).toMatchObject({
      id: ids.organizationId,
      tenant_id: 't1',
      parent_organization_id: 'g1',
      type: 'school',
    });
    expect(p.schools.create.mock.calls[0][0].data).toMatchObject({
      id: ids.schoolId,
      type: 'k12',
      organization_id: 'leaf',
      tenant_id: 't1',
    });
  });

  describe('retry after a unique conflict', () => {
    const request = { name: 'S', city: 'Nairobi' };
    function conflicted(existing: unknown) {
      const p = fake();
      p.$transaction.mockRejectedValue({ code: 'P2002' });
      p.schools.findFirst.mockResolvedValue(existing);
      return p;
    }
    const stored = {
      id: 'school',
      name: 'S',
      address: null,
      phone: null,
      email: null,
      type: 'k12',
      level: null,
      city: 'Nairobi',
      country: null,
    };

    it('returns the exact stored school when the replay carries identical content', async () => {
      const p = conflicted(stored);
      await expect(
        createOwnerSchool(p, 'g1', 't1', request, 'u1', KEY),
      ).resolves.toBe(stored);
      expect(p.schools.findFirst.mock.calls[0][0].where).toMatchObject({
        tenant_id: 't1',
        organizations: {
          is: { tenant_id: 't1', parent_organization_id: 'g1', type: 'school' },
        },
      });
    });

    it.each([
      ['name', { name: 'Other' }],
      ['address', { address: 'x' }],
      ['phone', { phone: '1' }],
      ['email', { email: 'a@b.c' }],
      ['type', { type: 'tvet' }],
      ['level', { level: 'x' }],
      ['city', { city: 'Mombasa' }],
      ['country', { country: 'KE' }],
    ])('conflicts when the replay differs in %s', async (_f, diff) => {
      const p = conflicted(stored);
      await expect(
        createOwnerSchool(p, 'g1', 't1', { ...request, ...diff }, 'u1', KEY),
      ).rejects.toThrow(ConflictException);
    });

    it('conflicts when the bound identity has no stored school, and rethrows other errors', async () => {
      await expect(
        createOwnerSchool(conflicted(null), 'g1', 't1', request, 'u1', KEY),
      ).rejects.toThrow(ConflictException);
      const p = fake();
      const boom = new Error('db down');
      p.$transaction.mockRejectedValue(boom);
      await expect(
        createOwnerSchool(p, 'g1', 't1', request, 'u1', KEY),
      ).rejects.toBe(boom);
      p.$transaction.mockRejectedValue('string failure');
      await expect(
        createOwnerSchool(p, 'g1', 't1', request, 'u1', KEY),
      ).rejects.toBe('string failure');
    });
  });
});

describe('findOwnerSchoolProvisioning', () => {
  it('reports not_found, completed, or conflicts on different content', async () => {
    const p = fake();
    p.schools.findFirst.mockResolvedValue(null);
    await expect(
      findOwnerSchoolProvisioning(p, 'g1', 't1', 'u1', KEY, { name: 'S' }),
    ).resolves.toEqual({
      status: 'not_found',
    });
    const row = {
      id: 'sch',
      name: 'S',
      address: null,
      phone: null,
      email: null,
      type: 'k12',
      level: null,
      city: null,
      country: null,
    };
    p.schools.findFirst.mockResolvedValue(row);
    await expect(
      findOwnerSchoolProvisioning(p, 'g1', 't1', 'u1', KEY, { name: 'S' }),
    ).resolves.toEqual({
      status: 'completed',
      school_id: 'sch',
    });
    await expect(
      findOwnerSchoolProvisioning(p, 'g1', 't1', 'u1', KEY, {
        name: 'Different',
      }),
    ).rejects.toThrow(ConflictException);
    await expect(
      findOwnerSchoolProvisioning(p, 'g1', 't1', 'u1', 'bad', { name: 'S' }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe('updateOwnerSchool / archiveOwnerSchool leaf resolution', () => {
  it('404s an unknown school, 400s a school without scope or whose scope is not a leaf', async () => {
    const p = fake();
    p.schools.findFirst.mockResolvedValue(null);
    await expect(updateOwnerSchool(p, 's1', 't1', {})).rejects.toThrow(
      NotFoundException,
    );
    p.schools.findFirst.mockResolvedValue({ id: 's1', organization_id: null });
    await expect(updateOwnerSchool(p, 's1', 't1', {})).rejects.toThrow(
      'no authorization scope',
    );
    p.schools.findFirst.mockResolvedValue({ id: 's1', organization_id: 'o1' });
    p.organizations.findFirst.mockResolvedValue(null);
    await expect(archiveOwnerSchool(p, 's1', 't1')).rejects.toThrow(
      'not a valid leaf',
    );
    expect(p.organizations.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      type: { not: 'group' },
    });
  });

  function resolved() {
    const p = fake();
    p.schools.findFirst.mockResolvedValue({ id: 's1', organization_id: 'o1' });
    p.organizations.findFirst.mockResolvedValue({ id: 'o1' });
    return p;
  }

  it('mirrors name/is_active onto the scope row and clears archived_at on reactivation', async () => {
    const p = resolved();
    await updateOwnerSchool(p, 's1', 't1', { name: 'N', is_active: true });
    expect(p.organizations.updateMany).toHaveBeenCalledWith({
      where: { id: 'o1', tenant_id: 't1' },
      data: { name: 'N', is_active: true },
    });
    expect(p.schools.update.mock.calls[0][0]).toMatchObject({
      where: { id: 's1', tenant_id: 't1' },
      data: { name: 'N', is_active: true, archived_at: null },
    });
  });

  it('does not touch the scope row when only profile fields change', async () => {
    const p = resolved();
    await updateOwnerSchool(p, 's1', 't1', { phone: '1' });
    expect(p.organizations.updateMany).not.toHaveBeenCalled();
    expect(p.schools.update.mock.calls[0][0].data).toEqual({ phone: '1' });
  });

  it('fails loudly when the scope row vanished during the update', async () => {
    const p = resolved();
    p.organizations.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      updateOwnerSchool(p, 's1', 't1', { name: 'N' }),
    ).rejects.toThrow(InternalServerErrorException);
    expect(p.schools.update).not.toHaveBeenCalled();
  });

  it('archives profile and scope together, and fails if either side missed', async () => {
    const p = resolved();
    await expect(archiveOwnerSchool(p, 's1', 't1')).resolves.toEqual({
      count: 1,
    });
    expect(p.organizations.updateMany).toHaveBeenCalledWith({
      where: { id: 'o1', tenant_id: 't1' },
      data: { is_active: false },
    });
    p.schools.updateMany.mockResolvedValue({ count: 0 });
    await expect(archiveOwnerSchool(p, 's1', 't1')).rejects.toThrow(
      'complete scope pair',
    );
    p.schools.updateMany.mockResolvedValue({ count: 1 });
    p.organizations.updateMany.mockResolvedValue({ count: 0 });
    await expect(archiveOwnerSchool(p, 's1', 't1')).rejects.toThrow(
      InternalServerErrorException,
    );
  });
});

describe('inviteOwnerSchoolPrincipal', () => {
  const staffRow = { id: 'st1', user_id: 'pu1' };
  function setup(
    staff: Record<string, unknown>,
    school: unknown = { id: 's1', organization_id: 'o1' },
  ) {
    const p = fake();
    p.schools.findFirst.mockResolvedValue(school);
    const staffService = { create: jest.fn().mockResolvedValue(staff) };
    return { p, staffService };
  }
  const call = (p: any, s: any) =>
    inviteOwnerSchoolPrincipal(p, s, 's1', 'a@b.c', 'Ann', 'owner1', 't1');

  it('404s an unknown school and one with no organization, before provisioning anyone', async () => {
    const a = setup(staffRow, null);
    await expect(call(a.p, a.staffService)).rejects.toThrow('School not found');
    const b = setup(staffRow, { id: 's1', organization_id: null });
    await expect(call(b.p, b.staffService)).rejects.toThrow('no organization');
    expect(a.staffService.create).not.toHaveBeenCalled();
    expect(b.staffService.create).not.toHaveBeenCalled();
  });

  it('provisions a PRINCIPAL scoped to the school organization and assigns them tenant-bound', async () => {
    const { p, staffService } = setup(staffRow);
    await expect(call(p, staffService)).resolves.toEqual({
      success: true,
      schoolId: 's1',
      principalId: 'pu1',
      staffId: 'st1',
      invitationStatus: 'completed',
    });
    expect(staffService.create.mock.calls[0][0]).toMatchObject({
      role: 'principal',
      organizationId: 'o1',
    });
    expect(p.schools.updateMany.mock.calls[0][0].where).toEqual({
      id: 's1',
      tenant_id: 't1',
      organization_id: 'o1',
    });
  });

  it('reports pending reconciliation with its id and success=false', async () => {
    const { p, staffService } = setup({
      ...staffRow,
      provisioning_status: 'pending_reconciliation',
      reconciliation_id: 'rec1',
    });
    await expect(call(p, staffService)).resolves.toMatchObject({
      success: false,
      invitationStatus: 'pending_reconciliation',
      reconciliationId: 'rec1',
    });
  });

  it('fails when provisioning returned no user, or the assignment did not land', async () => {
    const a = setup({ id: 'st1', user_id: null });
    await expect(call(a.p, a.staffService)).rejects.toThrow('no user identity');
    expect(a.p.schools.updateMany).not.toHaveBeenCalled();
    const b = setup(staffRow);
    b.p.schools.updateMany.mockResolvedValue({ count: 0 });
    await expect(call(b.p, b.staffService)).rejects.toThrow('needs recovery');
  });
});
