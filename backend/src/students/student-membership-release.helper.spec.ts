import { TERMINAL_CREDIT_STATUSES } from '../finance/invoice-status';
// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
import { Prisma } from '@prisma/client';
import { releaseStudentMemberships } from './student-membership-release.helper';

/**
 * Two lifecycle paths remove a student — softDeleteStudentCascade and
 * transitionStudentStatus (withdraw / graduate / transfer). Each kept its own
 * hand-written list of releases, and they drifted: both released the bed and
 * the bus seat, NEITHER released the boarding-HOUSE allocation, and neither
 * closed club memberships. Since no writer anywhere could clear either one, a
 * leaver held a house place and a club place forever — against a fixed
 * boarding_houses.capacity and a fixed club max_members.
 */
describe('releaseStudentMemberships [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments]', () => {
  const STUDENT = 'stu-1';
  const TENANT = 'tenant-1';
  const DAY = new Date('2026-08-20T00:00:00.000Z');
  const NOW = new Date('2026-08-20T09:30:00.000Z');

  const makeTx = () => ({
    bed_allocations: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    transport_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    club_memberships: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    student_house_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    transport_trip_assignments: {
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    // The existence probe for the transport tables (a migrated deployment).
    $queryRaw: jest.fn().mockResolvedValue([{ present: true }]),
    $executeRaw: jest.fn().mockResolvedValue(1),
  });

  const run = async (tx: ReturnType<typeof makeTx>) =>
    releaseStudentMemberships(tx as unknown as Prisma.TransactionClient, {
      studentId: STUDENT,
      tenantId: TENANT,
      day: DAY,
      now: NOW,
    });

  it('vacates the bed', async () => {
    const tx = makeTx();
    await run(tx);
    expect(tx.bed_allocations.updateMany).toHaveBeenCalledWith({
      where: { student_id: STUDENT, tenant_id: TENANT, status: 'occupied' },
      data: { status: 'vacated', deallocation_date: DAY, updated_at: NOW },
    });
  });

  it('deactivates the transport assignment', async () => {
    const tx = makeTx();
    await run(tx);
    expect(tx.transport_assignments.updateMany).toHaveBeenCalledWith({
      where: { student_id: STUDENT, tenant_id: TENANT, is_active: true },
      data: { is_active: false, end_date: DAY, updated_at: NOW },
    });
  });

  /**
   * club_memberships has is_active + left_date and no deleted_at, and the
   * roster read filters on neither students.deleted_at nor is_active — so a
   * removed student stayed on the club list and kept holding a slot.
   */
  it('REGRESSION: closes the club membership', async () => {
    const tx = makeTx();
    await run(tx);
    expect(tx.club_memberships.updateMany).toHaveBeenCalledWith({
      where: { student_id: STUDENT, tenant_id: TENANT, is_active: true },
      data: { is_active: false, left_date: DAY, updated_at: NOW },
    });
  });

  /**
   * boarding_house_allocations has no Prisma model and, before this, no writer
   * that could END an allocation: the only mutations were an INSERT of
   * 'pending' and an UPDATE to 'active' | 'rejected'.
   */
  it('REGRESSION: vacates the boarding-HOUSE allocation', async () => {
    const tx = makeTx();
    await run(tx);
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    const sql = tx.$executeRaw.mock.calls[0][0] as Prisma.Sql;
    const text = sql.strings.join('?');
    expect(text).toContain('public.boarding_house_allocations');
    expect(text).toContain("SET status = 'vacated'");
    // BOTH open states — a pending request must not survive the student.
    expect(text).toContain("status IN ('pending', 'active')");
    // Tenant-scoped: backend Prisma runs as service_role and BYPASSES RLS.
    expect(text).toContain('tenant_id =');
    expect(sql.values).toEqual([STUDENT, TENANT]);
  });

  it('ends a tertiary hostel stay of the learner in this tenant (FR-019)', async () => {
    const tx = makeTx();
    await run(tx);
    const statements = (tx.$queryRaw.mock.calls as unknown[][]).map(
      (call) => call[0] as Prisma.Sql,
    );
    const stay = statements.find((sql) =>
      sql?.strings?.join('?').includes('public.hostel_allocations'),
    );
    expect(stay?.strings.join('?')).toContain('a.tenant_id =');
    // Billed rows (learner, tenant twice, terminal states), then the writes.
    const billed = [STUDENT, TENANT, TENANT, ...TERMINAL_CREDIT_STATUSES];
    const ended = [DAY, STUDENT, TENANT, TENANT, TENANT, TENANT];
    expect(stay?.values).toEqual([...billed, ...ended]);
  });

  it('scopes every release to the tenant as well as the student', async () => {
    const tx = makeTx();
    await run(tx);
    for (const call of [
      tx.bed_allocations.updateMany.mock.calls[0][0],
      tx.transport_assignments.updateMany.mock.calls[0][0],
      tx.club_memberships.updateMany.mock.calls[0][0],
    ]) {
      expect(call.where.tenant_id).toBe(TENANT);
      expect(call.where.student_id).toBe(STUDENT);
    }
  });

  it('uses the tenant-local calendar DAY for every @db.Date column', async () => {
    const tx = makeTx();
    await run(tx);
    expect(
      tx.bed_allocations.updateMany.mock.calls[0][0].data.deallocation_date,
    ).toBe(DAY);
    expect(
      tx.transport_assignments.updateMany.mock.calls[0][0].data.end_date,
    ).toBe(DAY);
    expect(tx.club_memberships.updateMany.mock.calls[0][0].data.left_date).toBe(
      DAY,
    );
  });

  /**
   * `student_house_assignments` has is_active + end_date and no deleted_at, and
   * `assignStudentToHouse` never clears it. The houses roster _count filters on
   * is_active + the current year, so a mid-year leaver kept inflating the house
   * they left, with no writer anywhere able to release them.
   */
  it('REGRESSION: releases the house-competition assignment', async () => {
    const tx = makeTx();
    await run(tx);
    expect(tx.student_house_assignments.updateMany).toHaveBeenCalledWith({
      where: {
        student_id: STUDENT,
        tenant_id: TENANT,
        // `{ not: false }` also releases the NULL rows the nullable
        // `Boolean? @default(true)` column allows.
        is_active: { not: false },
      },
      data: { is_active: false, end_date: DAY, updated_at: NOW },
    });
  });

  /**
   * BPA-TRANSPORT: a leaver kept the seat they held on a trip - it counted
   * against the vehicle's capacity forever, because nothing ended it. The seat
   * ends with the other memberships; history is retained (status, not delete).
   */
  it('ends the trip seats the learner holds, scoped to the tenant', async () => {
    const tx = makeTx();
    await run(tx);
    expect(tx.transport_trip_assignments.updateMany).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, student_id: STUDENT, status: 'assigned' },
      data: { status: 'ended', ended_at: NOW, updated_at: NOW },
    });
  });

  it('audits the seats it ends, and writes nothing when none were held', async () => {
    const tx = makeTx();
    await run(tx);
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: null,
        action: 'transport.assignment.ended',
        changes: {
          student_id: STUDENT,
          seats_ended: 2,
          cause: 'learner_withdrawn',
        },
      }),
    });
    const none = makeTx();
    none.transport_trip_assignments.updateMany.mockResolvedValue({ count: 0 });
    await run(none);
    expect(none.audit_logs.create).not.toHaveBeenCalled();
  });

  it('leaves a deployment without the transport tables untouched', async () => {
    const tx = makeTx();
    tx.$queryRaw.mockResolvedValue([{ present: false }]);
    const counts = await run(tx);
    // Probed, never attempted: a missing-table error would abort the caller's
    // whole transaction.
    // The probe, then the hostel stay statement (feature 06 FR-019).
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.transport_trip_assignments.updateMany).not.toHaveBeenCalled();
    expect(counts.tripSeatsReleased).toBe(0);
    expect(counts.bedsReleased).toBe(1);
  });

  it('reports what it actually changed, for callers that tally', async () => {
    const tx = makeTx();
    const counts = await run(tx);
    expect(counts).toEqual({
      bedsReleased: 1,
      transportReleased: 1,
      clubsReleased: 1,
      houseAssignmentsReleased: 1,
      boardingHouseAllocationsReleased: 1,
      tripSeatsReleased: 2,
    });
  });
});
