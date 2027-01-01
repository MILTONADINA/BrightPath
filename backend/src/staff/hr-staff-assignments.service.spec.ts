import { Test } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { AssignmentContext } from '../boarding/assignment-lifecycle.helper';
import { hrAssignmentFixture } from './hr-staff-assignments.spec-helper';
import { HrStaffAssignmentsService } from './hr-staff-assignments.service';
import type { HrAssignmentInput } from './hr-staff-assignment-target.helper';

// The decision's own second factor is proven on the real route
// (assignment-routes.repo-contract.test.ts, AC13); here it is live.
jest.mock('../auth/mfa-session-proof.helper', () => ({
  ...jest.requireActual<object>('../auth/mfa-session-proof.helper'),
  loadSessionElevation: () => Promise.resolve({ factorId: 'factor' }),
}));

const context: AssignmentContext = {
  tenantId: 'tenant-1',
  schoolId: 'school-1',
  actorId: 'approver-1',
  scope: { tenantWide: false, organizationIds: ['school-1'] },
};
const input: HrAssignmentInput = {
  action: 'ISSUE',
  prior_id: null,
  intent_id: 'intent-1',
  employment_id: 'employment-1',
  kind: 'department',
  target_id: 'department-1',
  effective_from: new Date('2026-01-01'),
  effective_to: null,
  reason: 'Recorded employment assignment',
  evidence_ref: 'paper-1',
  evidence_provenance: 'School nomination and existing department link',
};
async function fixture() {
  const f = hrAssignmentFixture();
  const port = { isNamedApprover: jest.fn(async () => true) };
  const module = await Test.createTestingModule({
    providers: [
      { provide: PrismaService, useValue: f.prisma },
      {
        provide: HrStaffAssignmentsService,
        inject: [PrismaService],
        useFactory: (db: PrismaService) =>
          new HrStaffAssignmentsService(db, port),
      },
    ],
  }).compile();
  return {
    ...f,
    prisma: module.get(PrismaService),
    service: module.get(HrStaffAssignmentsService),
    port,
  };
}

describe('J164 effective-dated employment assignment producer', () => {
  it('refuses by default and forbids self-approval by user identity, not staff record id', async () => {
    const f = await fixture();
    await expect(
      new HrStaffAssignmentsService(f.prisma).append(context, input),
    ).rejects.toMatchObject({
      response: {
        code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
        next_action: 'INVITE_AND_NAME_APPROVER',
      },
    });
    await expect(
      f.service.append({ ...context, actorId: 'person-1' }, input),
    ).rejects.toMatchObject({
      response: { code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' },
    });
    expect(f.assignments).toHaveLength(0);
    expect(f.audits).toHaveLength(0);
  });
  it('checks the named family, exact employment/leaf/staff, authoritative target and durable replay without creating any other grant', async () => {
    const f = await fixture();
    const row = await f.service.append(context, input);
    expect(f.port.isNamedApprover).toHaveBeenCalledWith(
      'school-1',
      'employment.assignments',
      'approver-1',
      f.tx,
    );
    expect(f.tx.hr_employments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        id: 'employment-1',
      },
    });
    expect(f.tx.staff.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        id: 'staff-1',
        deleted_at: null,
      },
      select: { id: true, user_id: true },
    });
    expect(row).toMatchObject({
      actor_id: 'approver-1',
      effective_from: input.effective_from,
      actor_id: context.actorId,
      decision_action: 'ISSUE',
      decision_reason: input.reason,
      evidence_ref: 'paper-1',
      evidence_provenance: input.evidence_provenance,
    });
    await expect(f.service.append(context, input)).resolves.toEqual(row);
    for (const change of [
      { reason: 'changed' },
      { target_id: 'other' },
      { action: 'REVOKE', prior_id: row.id },
    ]) {
      await expect(
        f.service.append(context, { ...input, ...change } as HrAssignmentInput),
      ).rejects.toBeInstanceOf(ConflictException);
    }
    f.port.isNamedApprover.mockResolvedValue(false);
    await expect(f.service.append(context, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(f.assignments).toHaveLength(1);
    expect(f.audits).toHaveLength(1);
    expect(JSON.stringify(f.audits)).not.toContain('paper-1');
    expect(f.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'ReadCommitted',
    });
  });
  it.each(['scope', 'lock', 'employment', 'staff'])(
    'refuses a missing/foreign %s without effects',
    async (missing) => {
      const f = await fixture();
      if (missing === 'lock') f.tx.$queryRaw.mockResolvedValue([]);
      if (missing === 'employment')
        f.tx.hr_employments.findFirst.mockResolvedValue(null);
      if (missing === 'staff') f.tx.staff.findFirst.mockResolvedValue(null);
      const caller =
        missing === 'scope'
          ? {
              ...context,
              scope: { tenantWide: false, organizationIds: ['school-2'] },
            }
          : context;
      await expect(f.service.append(caller, input)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(f.assignments).toHaveLength(0);
      // Named or not is asked before any target; only scope refuses earlier.
      expect(f.port.isNamedApprover).toHaveBeenCalledTimes(
        missing === 'scope' ? 0 : 1,
      );
    },
  );
  it('refuses times of day rather than silently truncating PostgreSQL DATE', async () => {
    const f = await fixture();
    for (const change of [
      { effective_from: new Date('2026-01-01T01:00:00Z') },
      { effective_to: new Date('2026-02-01T01:00:00Z') },
    ]) {
      await expect(
        f.service.append(context, { ...input, ...change }),
      ).rejects.toMatchObject({
        response: { code: 'HR_ASSIGNMENT_DATE_REQUIRED' },
      });
    }
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });
  it('refuses periods outside active employment, including unbounded periods against a finite contract', async () => {
    const f = await fixture();
    f.employment.status = 'ended';
    await expect(f.service.append(context, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    f.employment.status = 'active';
    await expect(
      f.service.append(context, {
        ...input,
        effective_from: new Date('2025-01-01'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    f.employment.effective_to = new Date('2026-06-01');
    await expect(f.service.append(context, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    await expect(
      f.service.append(context, {
        ...input,
        effective_to: new Date('2026-07-01'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await f.service.append(context, {
      ...input,
      effective_to: new Date('2026-06-01'),
    });
    expect(f.assignments).toHaveLength(1);
  });
  it('refuses a scheduled or effected exit intersecting the period, but queries only live transitions and allows ending exactly at the exit', async () => {
    const f = await fixture();
    f.tx.hr_exit_transitions.findFirst.mockResolvedValueOnce({ id: 'exit-1' });
    await expect(f.service.append(context, input)).rejects.toBeInstanceOf(
      ConflictException,
    );
    const end = new Date('2026-06-01');
    await f.service.append(context, { ...input, effective_to: end });
    expect(f.tx.hr_exit_transitions.findFirst).toHaveBeenLastCalledWith({
      where: {
        tenant_id: 'tenant-1',
        organization_id: 'school-1',
        employment_id: 'employment-1',
        state: { in: ['scheduled', 'effected'] },
        effective_at: { lt: end },
      },
      select: { id: true },
    });
  });
  it.each(['department', 'class', 'subject', 'job'])(
    'reconciles %s only to an existing scoped authoritative source',
    async (kind) => {
      const f = await fixture();
      if (kind === 'job') {
        await expect(
          f.service.append(context, { ...input, kind }),
        ).rejects.toMatchObject({
          response: { code: 'HR_ASSIGNMENT_TARGET_NOT_AVAILABLE' },
        });
        expect(f.assignments).toHaveLength(0);
        return;
      }
      const row = await f.service.append(context, { ...input, kind });
      expect(row).toMatchObject({ kind, target_id: input.target_id });
      if (kind === 'department') {
        expect(f.tx.staff_departments.findFirst).toHaveBeenCalledWith({
          where: {
            tenant_id: 'tenant-1',
            staff_id: 'staff-1',
            department_id: 'department-1',
            joined_at: { lte: input.effective_from },
            left_at: null,
            staff: {
              tenant_id: 'tenant-1',
              organization_id: 'school-1',
              deleted_at: null,
            },
            departments: {
              tenant_id: 'tenant-1',
              organization_id: 'school-1',
              is_active: true,
            },
          },
          select: { id: true },
        });
      } else if (kind === 'class') {
        expect(f.tx.classes.findFirst).toHaveBeenCalledWith({
          where: {
            tenant_id: 'tenant-1',
            organization_id: 'school-1',
            id: 'department-1',
            class_teacher_id: 'staff-1',
            is_active: true,
          },
          select: { id: true },
        });
      } else {
        expect(f.tx.subject_assignments.findFirst).toHaveBeenCalledWith({
          where: {
            tenant_id: 'tenant-1',
            id: 'department-1',
            teacher_user_id: 'person-1',
            is_active: true,
            classes: {
              tenant_id: 'tenant-1',
              organization_id: 'school-1',
              is_active: true,
            },
            subjects: { tenant_id: 'tenant-1', is_active: true },
          },
          select: { id: true },
        });
      }
    },
  );
  it.each(['department', 'class', 'subject'])(
    'refuses missing %s authority without creating or rewriting upstream rows',
    async (kind) => {
      const f = await fixture();
      f.tx.staff_departments.findFirst.mockResolvedValue(null);
      f.tx.classes.findFirst.mockResolvedValue(null);
      f.tx.subject_assignments.findFirst.mockResolvedValue(null);
      await expect(
        f.service.append(context, { ...input, kind }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(f.assignments).toHaveLength(0);
      expect(f.audits).toHaveLength(0);
    },
  );
  it('appends a correction and revocation, retaining the original and permitting revocation after employment or target ends', async () => {
    const f = await fixture();
    const first = await f.service.append(context, input);
    const original = JSON.stringify(first);
    const second = await f.service.append(context, {
      ...input,
      action: 'CORRECT',
      prior_id: first.id,
      intent_id: 'correction-1',
      effective_from: new Date('2026-03-01'),
      effective_to: new Date('2026-06-01'),
    });
    expect(second).toMatchObject({
      prior_id: first.id,
      effective_from: new Date('2026-03-01'),
    });
    expect(JSON.stringify(first)).toBe(original);
    f.employment.status = 'ended';
    f.tx.staff_departments.findFirst.mockResolvedValue(null);
    const revoke: HrAssignmentInput = {
      ...input,
      action: 'REVOKE',
      prior_id: second.id,
      intent_id: 'end-1',
      effective_from: new Date('2026-04-01'),
    };
    const ending = await f.service.append(context, revoke);
    await expect(f.service.append(context, revoke)).resolves.toEqual(ending);
    await expect(
      f.service.append(context, { ...revoke, reason: 'changed' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      f.service.append(context, { ...input, intent_id: 'end-1' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.assignments).toHaveLength(2);
    expect(f.endings).toHaveLength(2);
    expect(f.audits).toHaveLength(3);
    expect(JSON.stringify(first)).toBe(original);
  });
  it('refuses stale, missing or out-of-period predecessors and overlapping replacements', async () => {
    const f = await fixture();
    const first = await f.service.append(context, {
      ...input,
      effective_to: new Date('2026-06-01'),
    });
    const correction: HrAssignmentInput = {
      ...input,
      action: 'CORRECT',
      prior_id: first.id,
      intent_id: 'correction-1',
      effective_from: new Date('2026-03-01'),
    };
    await expect(
      f.service.append(context, { ...input, intent_id: 'overlap' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      f.service.append(context, { ...correction, prior_id: 'missing' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      f.service.append(context, {
        ...correction,
        action: 'REVOKE',
        effective_from: new Date('2025-01-01'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      f.service.append(context, {
        ...correction,
        effective_from: new Date('2026-06-01'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await f.service.append(context, {
      ...input,
      intent_id: 'future',
      effective_from: new Date('2026-06-01'),
    });
    await expect(f.service.append(context, correction)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(f.endings).toHaveLength(0);
    await f.service.append(context, {
      ...correction,
      effective_to: new Date('2026-06-01'),
    });
    await expect(
      f.service.append(context, { ...correction, intent_id: 'stale' }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.endings).toHaveLength(1);
  });
  it('corrects an authoritative target with a retained predecessor, not an overwrite or an academic writer', async () => {
    const f = await fixture();
    const first = await f.service.append(context, input);
    const original = JSON.stringify(first);
    const corrected = await f.service.append(context, {
      ...input,
      action: 'CORRECT',
      prior_id: first.id,
      intent_id: 'target-correction',
      kind: 'class',
      target_id: 'class-1',
      effective_from: new Date('2026-03-01'),
    });
    expect(corrected).toMatchObject({
      prior_id: first.id,
      kind: 'class',
      target_id: 'class-1',
    });
    expect(JSON.stringify(first)).toBe(original);
    expect(f.endings).toHaveLength(1);
    expect(f.assignments).toHaveLength(2);
  });
  it('rolls back the assignment if its atomic audit cannot commit', async () => {
    const f = await fixture();
    f.tx.audit_logs.create.mockRejectedValueOnce(
      new Error('audit unavailable'),
    );
    await expect(f.service.append(context, input)).rejects.toThrow(
      'audit unavailable',
    );
    expect(f.assignments).toHaveLength(0);
    expect(f.audits).toHaveLength(0);
  });
});
