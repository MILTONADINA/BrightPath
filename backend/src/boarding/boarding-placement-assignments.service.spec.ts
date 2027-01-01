import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  BoardingPlacementAssignmentsService,
  type PlacementAssignmentInput,
} from './boarding-placement-assignments.service';
import { assignmentFixture } from './assignment-lifecycle.spec-helper';
import { hasPlacementCapability } from './boarding-placement-capability.helper';
import {
  sameAssignmentRequest,
  assignmentRequest,
  type AssignmentContext,
} from './assignment-lifecycle.helper';

// The decision's own second factor is proven on the real route
// (assignment-routes.repo-contract.test.ts, AC11); here it is live.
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
const start = new Date('2026-01-01T00:00:00Z');
const boundary = new Date('2026-06-01T00:00:00Z');
const input: PlacementAssignmentInput = {
  intent_id: 'intent-1',
  action: 'ISSUE',
  prior_id: null,
  dormitory_id: 'dorm-1',
  staff_user_id: 'person-1',
  capability: 'BOARDING_PLACE',
  reason: 'Named confidential support duty',
  evidence_ref: 'paper-1',
  evidence_provenance: 'School recorded nomination',
  effective_from: start,
  effective_to: null,
};
async function fixture() {
  const f = assignmentFixture('placement');
  const port = { isNamedApprover: jest.fn(async () => true) };
  const module = await Test.createTestingModule({
    providers: [
      { provide: PrismaService, useValue: f.prisma },
      {
        provide: BoardingPlacementAssignmentsService,
        inject: [PrismaService],
        useFactory: (prisma: PrismaService) =>
          new BoardingPlacementAssignmentsService(prisma, port),
      },
    ],
  }).compile();
  const service = module.get(BoardingPlacementAssignmentsService);
  return { ...f, prisma: module.get(PrismaService), port, service };
}

describe('J123 append-only placement assignment producer', () => {
  it('refuses by default with an actionable stable code, even for an administrator', async () => {
    const f = await fixture();
    const service = new BoardingPlacementAssignmentsService(f.prisma);
    await expect(service.append(context, input)).rejects.toMatchObject({
      response: {
        code: 'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
        next_action: 'INVITE_AND_NAME_APPROVER',
        unavailable: true,
      },
    });
    expect(f.assignments).toHaveLength(0);
    expect(f.audits).toHaveLength(0);
  });
  it('issues only scoped current named authority, with immutable evidence and atomic value-free audit', async () => {
    const f = await fixture();
    const row = await f.service.append(context, input);
    expect(f.port.isNamedApprover).toHaveBeenCalledWith(
      'school-1',
      'boarding.placement_assignments',
      'approver-1',
      f.tx,
    );
    expect(row).toMatchObject({
      tenant_id: 'tenant-1',
      organization_id: 'school-1',
      granted_by: 'approver-1',
      granted_at: start,
      decision_action: 'ISSUE',
      decision_reason: input.reason,
      evidence_ref: 'paper-1',
      evidence_provenance: input.evidence_provenance,
    });
    expect(f.audits).toHaveLength(1);
    expect(f.audits[0]).toMatchObject({
      action: 'boarding.placement.assignment.issue',
      changes: { action: 'ISSUE' },
    });
    expect(JSON.stringify(f.audits)).not.toContain('paper-1');
    expect(f.prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'ReadCommitted',
    });
  });
  it('replays the same intent but refuses a changed reason, actor, or operation', async () => {
    const f = await fixture();
    const first = await f.service.append(context, input);
    await expect(f.service.append(context, input)).resolves.toEqual(first);
    await expect(
      f.service.append(context, { ...input, reason: 'different' }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      f.service.append({ ...context, actorId: 'other-approver' }, input),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      f.service.append(context, {
        ...input,
        action: 'REVOKE',
        prior_id: first.id,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.assignments).toHaveLength(1);
    expect(f.audits).toHaveLength(1);
  });
  it('rechecks nomination on replay and refuses self-approval without effects', async () => {
    const f = await fixture();
    await f.service.append(context, input);
    f.port.isNamedApprover.mockResolvedValue(false);
    await expect(f.service.append(context, input)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    // A named assignee: only the self check can refuse them.
    f.port.isNamedApprover.mockResolvedValue(true);
    await expect(
      f.service.append(
        { ...context, actorId: input.staff_user_id },
        { ...input, intent_id: 'self' },
      ),
    ).rejects.toMatchObject({
      response: { code: 'ASSIGNMENT_SELF_APPROVAL_REFUSED' },
    });
    expect(f.assignments).toHaveLength(1);
  });
  it.each(['scope', 'dormitory', 'staff'])(
    'refuses an out-of-scope or missing %s without writing',
    async (missing) => {
      const f = await fixture();
      if (missing === 'dormitory') f.tx.$queryRaw.mockResolvedValue([]);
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
  it('appends a correction and scheduled revocation without overwriting the original; the live consumer changes exactly at the window', async () => {
    const f = await fixture();
    const first = await f.service.append(context, input);
    const before = JSON.stringify(first);
    const second = await f.service.append(context, {
      ...input,
      action: 'CORRECT',
      prior_id: first.id,
      intent_id: 'intent-2',
      effective_from: boundary,
      effective_to: new Date('2027-01-01'),
      reason: 'Corrected duty window',
    });
    expect(JSON.stringify(first)).toBe(before);
    expect(second).toMatchObject({ prior_id: first.id, granted_at: boundary });
    expect(f.endings).toHaveLength(1);
    expect(f.assignments).toHaveLength(2);
    const end = await f.service.append(context, {
      ...input,
      action: 'REVOKE',
      prior_id: second.id,
      intent_id: 'intent-3',
      effective_from: new Date('2026-07-01'),
      reason: 'Duty ended',
    });
    await expect(
      f.service.append(context, {
        ...input,
        action: 'REVOKE',
        prior_id: second.id,
        intent_id: 'intent-3',
        effective_from: new Date('2026-07-01'),
        reason: 'Duty ended',
      }),
    ).resolves.toEqual(end);
    jest.useFakeTimers().setSystemTime(new Date('2026-05-01'));
    try {
      const read = () =>
        hasPlacementCapability(
          f.prisma,
          context.tenantId,
          input.staff_user_id,
          input.dormitory_id,
          context.schoolId,
          context.scope,
        );
      await expect(read()).resolves.toBe(true);
      jest.setSystemTime(boundary);
      await expect(read()).resolves.toBe(true);
      jest.setSystemTime(new Date('2026-07-01'));
      await expect(read()).resolves.toBe(false);
    } finally {
      jest.useRealTimers();
    }
    expect(f.audits).toHaveLength(3);
    expect(JSON.stringify(first)).toBe(before);
  });
  it('rejects overlap, stale correction, cross-resource prior and out-of-window revocation', async () => {
    const f = await fixture();
    const first = await f.service.append(context, {
      ...input,
      effective_to: boundary,
    });
    await expect(
      f.service.append(context, { ...input, intent_id: 'overlap' }),
    ).rejects.toBeInstanceOf(ConflictException);
    for (const effective_from of [new Date('2025-01-01'), boundary]) {
      await expect(
        f.service.append(context, {
          ...input,
          action: 'REVOKE',
          prior_id: first.id,
          intent_id: 'bad-end',
          effective_from,
        }),
      ).rejects.toBeInstanceOf(ConflictException);
    }
    await expect(
      f.service.append(context, {
        ...input,
        action: 'CORRECT',
        prior_id: 'missing',
        intent_id: 'bad-prior',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await f.service.append(context, {
      ...input,
      action: 'REVOKE',
      prior_id: first.id,
      intent_id: 'end-1',
      effective_from: new Date('2026-03-01'),
    });
    await expect(
      f.service.append(context, {
        ...input,
        action: 'CORRECT',
        prior_id: first.id,
        intent_id: 'stale',
        effective_from: new Date('2026-03-01'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      f.service.append(context, {
        ...input,
        action: 'REVOKE',
        prior_id: first.id,
        intent_id: 'end-1',
        effective_from: new Date('2026-04-01'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.assignments).toHaveLength(1);
    expect(f.endings).toHaveLength(1);
  });
  it('rolls back both ending and replacement when an overlapping correction or audit fails', async () => {
    const f = await fixture();
    const first = await f.service.append(context, {
      ...input,
      effective_to: boundary,
    });
    await f.service.append(context, {
      ...input,
      intent_id: 'future',
      effective_from: boundary,
    });
    await expect(
      f.service.append(context, {
        ...input,
        action: 'CORRECT',
        prior_id: first.id,
        intent_id: 'correction',
        effective_from: new Date('2026-03-01'),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(f.endings).toHaveLength(0);
    f.tx.audit_logs.create.mockRejectedValueOnce(
      new Error('audit unavailable'),
    );
    await expect(
      f.service.append(context, {
        ...input,
        staff_user_id: 'person-2',
        intent_id: 'audit-failure',
      }),
    ).rejects.toThrow('audit unavailable');
    expect(f.assignments).toHaveLength(2);
  });
  it('allows adjacent finite periods but not an unknown capability', async () => {
    const f = await fixture();
    await f.service.append(context, { ...input, effective_to: boundary });
    await f.service.append(context, {
      ...input,
      intent_id: 'adjacent',
      effective_from: boundary,
    });
    expect(f.assignments).toHaveLength(2);
    await expect(
      f.service.append(context, {
        ...input,
        capability: 'administrator',
      } as PlacementAssignmentInput),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it.each([
    { reason: '' },
    { evidence_ref: '' },
    { evidence_provenance: ' ' },
    { reason: 'x'.repeat(501) },
    { effective_from: new Date('invalid') },
    { effective_to: start },
    { effective_to: new Date('invalid') },
    { prior_id: 'unexpected' },
    { action: 'CORRECT', prior_id: null },
    { action: 'REVOKE', prior_id: 'prior', effective_to: boundary },
    { action: 'invented' },
  ])('refuses malformed decisions before effect: %p', async (change) => {
    const f = await fixture();
    await expect(
      f.service.append(context, {
        ...input,
        ...change,
      } as PlacementAssignmentInput),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(f.prisma.$transaction).not.toHaveBeenCalled();
  });
  it('compares replay values independently of JSONB key order and refuses non-records', () => {
    const request = assignmentRequest(context, input, {});
    expect(
      sameAssignmentRequest(
        Object.fromEntries(Object.entries(request).reverse()),
        request,
      ),
    ).toBe(true);
    for (const stored of [
      null,
      [],
      2,
      { ...request, extra: true },
      { ...request, reason: 'other' },
    ]) {
      expect(sameAssignmentRequest(stored, request)).toBe(false);
    }
  });
});
