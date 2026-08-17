import { buildFeeStructureUpdateData } from './fee-structure-update.helper';

describe('buildFeeStructureUpdateData', () => {
  it('copies every real fee_structures column that was supplied', () => {
    const data = buildFeeStructureUpdateData({
      name: 'Term 1 Tuition',
      category: 'tuition',
      amount: 45000,
      billing_frequency: 'termly',
      fee_type: 'mandatory',
      is_mandatory: true,
      is_active: true,
      academic_year_id: 'ay-2026',
      grade_level_id: 'grade-7',
    });

    expect(data).toEqual({
      name: 'Term 1 Tuition',
      category: 'tuition',
      amount: 45000,
      billing_frequency: 'termly',
      fee_type: 'mandatory',
      is_mandatory: true,
      is_active: true,
      academic_year_id: 'ay-2026',
      grade_level_id: 'grade-7',
      updated_at: expect.any(Date),
    });
  });

  it('always stamps updated_at even for an empty patch', () => {
    const data = buildFeeStructureUpdateData({});
    // Exactly one key: an empty PATCH must not send `undefined` columns to
    // Prisma, and must not invent defaults that overwrite live fee data.
    expect(Object.keys(data)).toEqual(['updated_at']);
    expect(data.updated_at).toBeInstanceOf(Date);
  });

  it('drops fields that are not real columns instead of 500ing in Prisma', () => {
    // R55-sib: the old `{...data}` spread forwarded phantom keys straight to
    // prisma.fee_structures.updateMany, which threw PrismaClientValidationError
    // so the whole edit silently failed to persist.
    const data = buildFeeStructureUpdateData({
      name: 'Lab Fee',
      description: 'phantom column dropped in a later migration',
      created_by: 'user-1',
      total_amount: 999,
    });

    expect(data.name).toBe('Lab Fee');
    expect(Object.keys(data).sort()).toEqual(['name', 'updated_at']);
  });

  it('refuses to carry an id or tenant_id from the request body', () => {
    // Prisma runs as service_role and bypasses RLS: the caller-supplied
    // tenant_id/id must never reach the update payload, or a PATCH could
    // re-home a fee structure into another tenant.
    const data = buildFeeStructureUpdateData({
      id: 'other-fee',
      tenant_id: 'tenant-victim',
      organization_id: 'org-victim',
      amount: 100,
    });

    expect(data).not.toHaveProperty('id');
    expect(data).not.toHaveProperty('tenant_id');
    expect(data).not.toHaveProperty('organization_id');
    expect(data.amount).toBe(100);
  });

  it('persists falsy values rather than treating them as absent', () => {
    // A truthiness check here would silently discard a deactivation, an
    // opt-out of mandatory, and a zero-amount (waived) fee.
    const data = buildFeeStructureUpdateData({
      amount: 0,
      is_mandatory: false,
      is_active: false,
      name: '',
      category: '',
      billing_frequency: '',
    });

    expect(data.amount).toBe(0);
    expect(data.is_mandatory).toBe(false);
    expect(data.is_active).toBe(false);
    expect(data.name).toBe('');
    expect(data.category).toBe('');
    expect(data.billing_frequency).toBe('');
  });

  it('passes explicit nulls through for the nullable columns', () => {
    // grade_level_id/fee_type are nullable: clearing a grade-level restriction
    // must actually write NULL, not be dropped as "no change supplied".
    const data = buildFeeStructureUpdateData({
      grade_level_id: null,
      fee_type: null,
    });

    expect(data.grade_level_id).toBeNull();
    expect(data.fee_type).toBeNull();
    expect(Object.keys(data).sort()).toEqual([
      'fee_type',
      'grade_level_id',
      'updated_at',
    ]);
  });

  it('treats an explicitly undefined field as absent', () => {
    const data = buildFeeStructureUpdateData({
      name: undefined,
      amount: undefined,
      is_active: true,
    });

    expect(Object.keys(data).sort()).toEqual(['is_active', 'updated_at']);
  });
});
