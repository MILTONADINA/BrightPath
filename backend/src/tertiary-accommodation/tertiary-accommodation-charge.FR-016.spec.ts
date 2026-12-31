/**
 * Feature 06 FR-016 (J104, O81): accommodation bills through the one fee
 * ledger as its own fee category.
 */
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import { AccommodationChargeViewDto } from './dto/tertiary-accommodation-response.dto';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { asPrisma } from '../common/testing/in-memory-where';
import {
  AccommodationStore,
  accommodationVersion,
  ACTOR,
  enrolment,
  LINE_FEE,
  NEXT_SEMESTER,
  OTHER_TENANT,
  OTHER_YEAR,
  SCHOOL,
  SEMESTER,
  SIBLING,
  student,
  TENANT,
  VERSION,
  YEAR,
  seen,
} from './tertiary-accommodation.spec-helper';
import { TertiaryApprovalsService } from './tertiary-approvals.service';
import { TertiaryAccommodationChargeService } from './tertiary-accommodation-charge.service';
import { TertiaryAllocationsService } from './tertiary-allocations.service';
import { TertiaryHostelRoomsService } from './tertiary-hostel-rooms.service';
import { TertiaryHostelsService } from './tertiary-hostels.service';
import { TertiaryResidencyService } from './tertiary-residency.service';

const actor = { tenantId: TENANT, actorId: ACTOR, schools: [SCHOOL] };
const bill = { fee_policy_version_id: VERSION };

async function setup() {
  const store = AccommodationStore.seeded();
  const prisma = asPrisma(store.client);
  const hostel = await new TertiaryHostelsService(prisma).create(actor, {
    organization_id: SCHOOL,
    hostel_code: 'H1',
    hostel_name: 'Baobab Hall',
  });
  // FR-019: a second person approves the hostel and the stay.
  const approvals = new TertiaryApprovalsService(prisma);
  const second = { ...actor, actorId: '30000000-0000-4000-8000-000000000002' };
  const room = await new TertiaryHostelRoomsService(prisma).add(
    actor,
    hostel.id,
    { room_number: '101', capacity: 2 },
  );
  await approvals.hostel(second, hostel.id, seen(store, hostel.id));
  const allocation = await new TertiaryAllocationsService(prisma).allocate(
    actor,
    {
      room_id: room.id,
      bed_number: 'A',
      semester_id: SEMESTER,
      student_program_enrollment_id: enrolment(1),
    },
  );
  await approvals.allocation(second, allocation.id, 0);
  return {
    store,
    allocationId: allocation.id,
    charges: new TertiaryAccommodationChargeService(prisma),
    residency: new TertiaryResidencyService(prisma),
  };
}

describe('FR-016 the accommodation charge (J104, O81)', () => {
  it('issues one exact invoice in the ledger from the published accommodation version', async () => {
    const { store, charges, allocationId } = await setup();

    const charge = await charges.charge(actor, allocationId, bill);
    expect(undeclaredResponseKeys(AccommodationChargeViewDto, charge)).toEqual(
      [],
    );

    expect(charge).toMatchObject({
      allocation_id: allocationId,
      invoice_number: `ACC-${allocationId}-1`,
      fee_policy_version_id: VERSION,
      currency: 'KES',
      total_amount: '18500.50',
      status: 'pending',
    });
    expect(store.rows.invoices).toHaveLength(1);
    const [invoice] = store.rows.invoices;
    expect(invoice).toMatchObject({
      id: charge.invoice_id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      student_id: student(1),
      academic_year_id: YEAR,
      fee_policy_version_id: VERSION,
      currency: 'KES',
      created_by: ACTOR,
    });
    expect(String(invoice.total_amount)).toBe('18500.5');
    expect(String(invoice.balance)).toBe('18500.5');
    expect(String(invoice.amount_paid)).toBe('0');
    expect(invoice.invoiceItems).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        fee_structure_id: LINE_FEE,
        description: 'Hostel, one semester',
      }),
    ]);
    const issued = (invoice.issue_date as Date).getTime();
    const due = (invoice.due_date as Date).getTime();
    expect((due - issued) / 86_400_000).toBe(14);
    expect(charge.due_date).toBe(
      (invoice.due_date as Date).toISOString().slice(0, 10),
    );
    expect(store.rows.audit_logs).toContainEqual(
      expect.objectContaining({
        action: 'tertiary.hostel_allocation.charged',
        resource_id: allocationId,
      }),
    );
  });

  it('returns the same invoice for a repeated or concurrent charge', async () => {
    const { store, charges, allocationId } = await setup();

    const [first, second] = await Promise.all([
      charges.charge(actor, allocationId, bill),
      charges.charge(actor, allocationId, bill),
    ]);

    expect(second).toEqual(first);
    await expect(charges.charge(actor, allocationId, bill)).resolves.toEqual(
      first,
    );
    expect(store.rows.invoices).toHaveLength(1);
  });

  it('refuses a second live charge from another version', async () => {
    const { store, charges, allocationId } = await setup();
    await charges.charge(actor, allocationId, bill);
    const other = '60000000-0000-4000-8000-000000000002';
    store.rows.fee_policy_versions.push(accommodationVersion({ id: other }));

    await expect(
      charges.charge(actor, allocationId, { fee_policy_version_id: other }),
    ).rejects.toThrow(ConflictException);
    expect(store.rows.invoices).toHaveLength(1);
  });

  const line = (category: string) => ({
    fee_structure_id: LINE_FEE,
    name: category,
    category,
    amount: '10.00',
  });

  it.each([
    ['a draft', { status: 'draft' }, ErrorCode.FINANCE_FEE_VERSION_UNPUBLISHED],
    [
      'a version with a tuition line',
      { lines: [line('accommodation'), line('tuition')] },
      ErrorCode.FINANCE_SCOPE_INVALID,
    ],
    [
      'the school boarding category',
      { lines: [line('boarding')] },
      ErrorCode.FINANCE_SCOPE_INVALID,
    ],
    [
      'a grade-level cohort',
      { cohort_all_grades: false, cohort_grade_level_id: LINE_FEE },
      ErrorCode.FINANCE_SCOPE_INVALID,
    ],
    [
      'another academic year',
      { academic_year_id: OTHER_YEAR },
      ErrorCode.FINANCE_SCOPE_INVALID,
    ],
    [
      'no explicit currency',
      { currency: null },
      ErrorCode.FINANCE_CURRENCY_UNRESOLVED,
    ],
  ])('refuses %s and issues nothing', async (_, change, code) => {
    const { store, charges, allocationId } = await setup();
    Object.assign(store.rows.fee_policy_versions[0], change);

    await expect(
      charges.charge(actor, allocationId, bill),
    ).rejects.toMatchObject({ code });
    expect(store.rows.invoices).toHaveLength(0);
  });

  it.each([
    ['of a sibling school', { organization_id: SIBLING }],
    ['of another tenant', { tenant_id: OTHER_TENANT }],
  ])('answers not found for a version %s', async (_, change) => {
    const { store, charges, allocationId } = await setup();
    Object.assign(store.rows.fee_policy_versions[0], change);

    await expect(
      charges.charge({ ...actor, schools: [SCHOOL] }, allocationId, bill),
    ).rejects.toThrow(NotFoundException);
  });

  it('answers not found when the finance authority is in another school', async () => {
    const { store, charges, allocationId } = await setup();

    await expect(
      charges.charge({ ...actor, schools: [SIBLING] }, allocationId, bill),
    ).rejects.toThrow(NotFoundException);
    expect(store.rows.invoices).toHaveLength(0);
  });

  it('does not charge a cancelled allocation or a withdrawn learner', async () => {
    const cancelled = await setup();
    await cancelled.residency.cancel(actor, cancelled.allocationId);
    const withdrawn = await setup();
    withdrawn.store.rows.students[0].deleted_at = new Date();

    await expect(
      cancelled.charges.charge(actor, cancelled.allocationId, bill),
    ).rejects.toThrow(ConflictException);
    await expect(
      withdrawn.charges.charge(actor, withdrawn.allocationId, bill),
    ).rejects.toThrow(NotFoundException);
  });

  it('will not cancel while the invoice is live, and will once finance has voided it', async () => {
    const { store, charges, residency, allocationId } = await setup();
    await charges.charge(actor, allocationId, bill);

    await expect(residency.cancel(actor, allocationId)).rejects.toThrow(
      'The accommodation invoice is still live; finance must void it first.',
    );
    store.rows.invoices[0].status = 'cancelled';
    await expect(residency.cancel(actor, allocationId)).resolves.toMatchObject({
      status: 'cancelled',
    });
  });

  it('issues a new numbered invoice after finance voided the last one', async () => {
    const { store, charges, allocationId } = await setup();
    const first = await charges.charge(actor, allocationId, bill);
    store.rows.invoices[0].status = 'void';

    const second = await charges.charge(actor, allocationId, bill);

    expect(second.invoice_number).toBe(`ACC-${allocationId}-2`);
    expect(second.invoice_id).not.toBe(first.invoice_id);
  });

  /** An invoice some other writer put in the ledger, not this allocation's. */
  const ledgerRow = (overrides: object) => ({
    id: 'aaaaaaaa-0000-4000-8000-000000000001',
    tenant_id: TENANT,
    organization_id: SCHOOL,
    student_id: student(1),
    invoice_number: 'OB-aaaaaaaa-0000-4000-8000-000000000001',
    fee_policy_version_id: VERSION,
    term_id: null,
    currency: 'KES',
    total_amount: '999.00',
    status: 'pending',
    deleted_at: null,
    ...overrides,
  });

  it.each([
    [
      'a sibling school for another learner',
      { organization_id: SIBLING, student_id: student(2) },
    ],
    ['a sibling school for this learner', { organization_id: SIBLING }],
    ['another learner of the school', { student_id: student(2) }],
  ])(
    'never returns an invoice of %s that holds the allocation number',
    async (_, owner) => {
      const { store, charges, allocationId } = await setup();
      store.rows.invoices.push(
        ledgerRow({ ...owner, invoice_number: `ACC-${allocationId}-1` }),
      );

      await expect(charges.charge(actor, allocationId, bill)).rejects.toThrow(
        'The accommodation invoice number of this allocation is already in use',
      );
      expect(store.rows.invoices).toHaveLength(1);
    },
  );

  it.each([
    ['a sibling school', { organization_id: SIBLING }],
    ['another learner', { student_id: student(2) }],
  ])(
    'does not let an invoice of %s block the cancellation',
    async (_, owner) => {
      const { store, residency, allocationId } = await setup();
      store.rows.invoices.push(
        ledgerRow({
          ...owner,
          invoice_number: `ACC-${allocationId}-1`,
          fee_policy_version_id: null,
        }),
      );

      await expect(
        residency.cancel(actor, allocationId),
      ).resolves.toMatchObject({ status: 'cancelled' });
    },
  );

  it.each([
    ['for the year', {}],
    ['for one term', { term_id: LINE_FEE }],
    ['already paid', { status: 'paid' }],
  ])(
    'refuses a version the learner already owes as a batch obligation %s',
    async (_, change) => {
      const { store, charges, allocationId } = await setup();
      store.rows.invoices.push(ledgerRow(change));

      await expect(charges.charge(actor, allocationId, bill)).rejects.toThrow(
        'The learner already holds a live fee obligation from this fee-policy version; it is not charged again.',
      );
      expect(store.rows.invoices).toHaveLength(1);
      expect(store.rows.audit_logs).not.toContainEqual(
        expect.objectContaining({
          action: 'tertiary.hostel_allocation.charged',
        }),
      );
    },
  );

  it.each([
    ['a voided obligation', { status: 'cancelled' }],
    ['a deleted obligation', { deleted_at: new Date() }],
    ["another learner's obligation", { student_id: student(2) }],
    ["a sibling school's obligation", { organization_id: SIBLING }],
    ["another tenant's obligation", { tenant_id: OTHER_TENANT }],
    ['an obligation of another version', { fee_policy_version_id: LINE_FEE }],
  ])('still charges past %s', async (_, change) => {
    const { store, charges, allocationId } = await setup();
    store.rows.invoices.push(ledgerRow(change));

    await expect(
      charges.charge(actor, allocationId, bill),
    ).resolves.toMatchObject({ invoice_number: `ACC-${allocationId}-1` });
  });

  it('charges a second semester although the first hostel invoice is live', async () => {
    const { store, charges, allocationId } = await setup();
    await charges.charge(actor, allocationId, bill);
    const next = await new TertiaryAllocationsService(
      asPrisma(store.client),
    ).allocate(actor, {
      room_id: String(store.rows.hostel_rooms[0].id),
      bed_number: 'A',
      semester_id: NEXT_SEMESTER,
      student_program_enrollment_id: enrolment(1),
    });
    await new TertiaryApprovalsService(asPrisma(store.client)).allocation(
      { ...actor, actorId: '30000000-0000-4000-8000-000000000002' },
      next.id,
      0,
    );

    await expect(charges.charge(actor, next.id, bill)).resolves.toMatchObject({
      invoice_number: `ACC-${next.id}-1`,
    });
    expect(store.rows.invoices).toHaveLength(2);
  });

  it('changes no money at check-in or check-out and never writes the legacy money columns', async () => {
    const { store, charges, residency, allocationId } = await setup();
    await charges.charge(actor, allocationId, bill);
    const invoices = JSON.stringify(store.rows.invoices);

    await residency.checkIn(actor, allocationId, {
      check_in_date: '2026-01-10',
    });
    await residency.checkOut(actor, allocationId, {
      check_out_date: '2026-01-12',
    });

    expect(JSON.stringify(store.rows.invoices)).toBe(invoices);
    expect(store.rows.hostel_allocations[0]).toMatchObject({
      payment_status: null,
      amount_paid: null,
    });
    expect(store.rows.hostel_allocations[0]).not.toHaveProperty('amount_due');
  });
});

describe('FR-016 only an approved, live stay is billed (J104)', () => {
  it.each([
    ['unapproved', { approved_by: null }, 'not approved yet'],
    ['cancelled', { status: 'cancelled' }, 'cancelled allocation'],
    ['ended', { status: 'checked_out' }, 'ended stay'],
  ])('issues nothing for an %s allocation', async (_name, over, said) => {
    const { store, charges, allocationId } = await setup();
    Object.assign(store.rows.hostel_allocations[0], over);
    await expect(charges.charge(actor, allocationId, bill)).rejects.toThrow(
      said,
    );
    expect(store.rows.invoices).toHaveLength(0);
  });
});
