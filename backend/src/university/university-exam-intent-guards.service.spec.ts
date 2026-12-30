import { Prisma } from '@prisma/client';
import { UniversityExamArrangementsService } from './university-exam-arrangements.service';
import { UniversityExamCustodyService } from './university-exam-custody.service';
import { UniversityExamIntegrityService } from './university-exam-integrity.service';
import { UniversityExamVenueEvidenceService } from './university-exam-venue-evidence.service';

const TENANT = 'tenant-1';
const USER = 'user-1';
const ctx = {
  tenantId: TENANT,
  userId: USER,
  organizationScope: { tenantWide: true, organizationIds: [] },
} as never;
const scoped = {
  tenantId: TENANT,
  userId: USER,
  organizationScope: { tenantWide: false, organizationIds: ['s1'] },
} as never;
const p2002 = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

describe('UniversityExamArrangementsService', () => {
  const make = () => {
    const prisma = {
      tenants: {
        findFirst: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      university_exam_arrangement_requests: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      university_exam_registrations: { findFirst: jest.fn() },
    };
    return {
      prisma,
      svc: new UniversityExamArrangementsService(prisma as never),
    };
  };
  const dto = { intent_id: 'in-1', reason: '  needs extra time ' } as never;

  it('refuses a school-scoped caller before any read', async () => {
    const { prisma, svc } = make();
    await expect(
      svc.requestArrangement(scoped, 'r1', dto),
    ).rejects.toBeDefined();
    expect(
      prisma.university_exam_arrangement_requests.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('replays the same intent for the same registration', async () => {
    const { prisma, svc } = make();
    const row = { id: 'a1', registration_id: 'r1' };
    prisma.university_exam_arrangement_requests.findFirst.mockResolvedValue(
      row,
    );
    await expect(svc.requestArrangement(ctx, 'r1', dto)).resolves.toBe(row);
    expect(
      prisma.university_exam_arrangement_requests.findFirst,
    ).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, intent_id: 'in-1' },
    });
    expect(
      prisma.university_exam_arrangement_requests.create,
    ).not.toHaveBeenCalled();
  });

  it('refuses an intent already used for another registration', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_arrangement_requests.findFirst.mockResolvedValue({
      registration_id: 'other',
    });
    await expect(svc.requestArrangement(ctx, 'r1', dto)).rejects.toThrow(
      'intent_id was already used for another arrangement request',
    );
  });

  it('is not found when the registration is outside the tenant', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_arrangement_requests.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue(null);
    await expect(svc.requestArrangement(ctx, 'r1', dto)).rejects.toThrow(
      'Exam registration not found for this tenant',
    );
    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      {
        where: { id: 'r1', tenant_id: TENANT },
        select: { id: true },
      },
    );
    expect(
      prisma.university_exam_arrangement_requests.create,
    ).not.toHaveBeenCalled();
  });

  it('records a trimmed request with server clock provenance', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_arrangement_requests.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: 'r1',
    });
    prisma.university_exam_arrangement_requests.create.mockResolvedValue({
      id: 'a1',
    });
    await expect(svc.requestArrangement(ctx, 'r1', dto)).resolves.toEqual({
      id: 'a1',
    });
    const data =
      prisma.university_exam_arrangement_requests.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      registration_id: 'r1',
      requested_by: USER,
      reason: 'needs extra time',
      intent_id: 'in-1',
      clock_timezone: 'Africa/Nairobi',
    });
    expect(data.requested_instant).toBeInstanceOf(Date);
  });

  it('maps a concurrent duplicate intent to a conflict and rethrows other errors', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_arrangement_requests.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: 'r1',
    });
    prisma.university_exam_arrangement_requests.create.mockRejectedValueOnce(
      p2002(),
    );
    await expect(svc.requestArrangement(ctx, 'r1', dto)).rejects.toThrow(
      'intent_id was already used',
    );
    const boom = new Error('db down');
    prisma.university_exam_arrangement_requests.create.mockRejectedValueOnce(
      boom,
    );
    await expect(svc.requestArrangement(ctx, 'r1', dto)).rejects.toBe(boom);
    const otherPrisma = new Prisma.PrismaClientKnownRequestError('x', {
      code: 'P2025',
      clientVersion: 'x',
    });
    prisma.university_exam_arrangement_requests.create.mockRejectedValueOnce(
      otherPrisma,
    );
    await expect(svc.requestArrangement(ctx, 'r1', dto)).rejects.toBe(
      otherPrisma,
    );
  });
});

describe('UniversityExamCustodyService', () => {
  const make = () => {
    const prisma = {
      university_exam_timetable: { findFirst: jest.fn() },
      university_exam_custody_gaps: { findFirst: jest.fn(), create: jest.fn() },
    };
    return { prisma, svc: new UniversityExamCustodyService(prisma as never) };
  };
  const dto = {
    intent_id: 'in-1',
    handover_kind: 'paper',
    gap_from_actor: ' alice ',
    gap_to_actor: 'bob ',
    gap_reason: ' sealed late ',
  } as never;

  it('refuses a school-scoped caller', async () => {
    const { prisma, svc } = make();
    await expect(svc.recordGap(scoped, 't1', dto)).rejects.toBeDefined();
    expect(
      prisma.university_exam_custody_gaps.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('needs two different actors (compared after trimming)', async () => {
    const { prisma, svc } = make();
    await expect(
      svc.recordGap(ctx, 't1', {
        ...(dto as object),
        gap_from_actor: 'x ',
        gap_to_actor: ' x',
      } as never),
    ).rejects.toThrow('A custody gap needs two different actors');
    expect(
      prisma.university_exam_custody_gaps.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('replays the same intent and refuses it for another slot', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_custody_gaps.findFirst.mockResolvedValue({
      timetable_id: 't1',
    });
    await expect(svc.recordGap(ctx, 't1', dto)).resolves.toEqual({
      timetable_id: 't1',
    });
    await expect(svc.recordGap(ctx, 't2', dto)).rejects.toThrow(
      'intent_id was already used for another custody gap',
    );
  });

  it('is not found for a slot outside the tenant', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_custody_gaps.findFirst.mockResolvedValue(null);
    prisma.university_exam_timetable.findFirst.mockResolvedValue(null);
    await expect(svc.recordGap(ctx, 't1', dto)).rejects.toThrow(
      'Exam timetable slot not found for tenant',
    );
    expect(prisma.university_exam_timetable.findFirst).toHaveBeenCalledWith({
      where: { id: 't1', tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('creates a trimmed, attributed gap', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_custody_gaps.findFirst.mockResolvedValue(null);
    prisma.university_exam_timetable.findFirst.mockResolvedValue({ id: 't1' });
    prisma.university_exam_custody_gaps.create.mockResolvedValue({ id: 'g1' });
    await svc.recordGap(ctx, 't1', dto);
    expect(prisma.university_exam_custody_gaps.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        timetable_id: 't1',
        handover_kind: 'paper',
        gap_from_actor: 'alice',
        gap_to_actor: 'bob',
        gap_reason: 'sealed late',
        recorded_by: USER,
        intent_id: 'in-1',
      },
    });
  });

  it('on a P2002 race returns the winner when same slot, conflicts otherwise', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_timetable.findFirst.mockResolvedValue({ id: 't1' });
    prisma.university_exam_custody_gaps.create.mockRejectedValue({
      code: 'P2002',
    });
    prisma.university_exam_custody_gaps.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ timetable_id: 't1', id: 'win' });
    await expect(svc.recordGap(ctx, 't1', dto)).resolves.toMatchObject({
      id: 'win',
    });
    prisma.university_exam_custody_gaps.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ timetable_id: 'other' });
    await expect(svc.recordGap(ctx, 't1', dto)).rejects.toThrow(
      'another custody gap',
    );
  });

  it('rethrows a P2002 with no winner and any other error', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_timetable.findFirst.mockResolvedValue({ id: 't1' });
    prisma.university_exam_custody_gaps.findFirst.mockResolvedValue(null);
    const dup = { code: 'P2002' };
    prisma.university_exam_custody_gaps.create.mockRejectedValueOnce(dup);
    await expect(svc.recordGap(ctx, 't1', dto)).rejects.toBe(dup);
    const other = new Error('x');
    prisma.university_exam_custody_gaps.create.mockRejectedValueOnce(other);
    await expect(svc.recordGap(ctx, 't1', dto)).rejects.toBe(other);
    prisma.university_exam_custody_gaps.create.mockRejectedValueOnce(null);
    await expect(svc.recordGap(ctx, 't1', dto)).rejects.toBeNull();
  });
});

describe('UniversityExamIntegrityService', () => {
  const make = () => {
    const tx = {
      university_exam_integrity_incidents: { create: jest.fn() },
      university_exam_integrity_evidence: { create: jest.fn() },
    };
    const prisma = {
      university_exam_timetable: { findFirst: jest.fn() },
      university_exam_registrations: { findFirst: jest.fn() },
      university_exam_integrity_incidents: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      $transaction: jest.fn((fn: (t: unknown) => unknown) => fn(tx)),
    };
    return {
      prisma,
      tx,
      svc: new UniversityExamIntegrityService(prisma as never),
    };
  };
  const dto = {
    intent_id: 'in-1',
    timetable_id: 't1',
    registration_id: 'r1',
    incident_kind: 'suspected_copying',
    reason: ' saw notes ',
  } as never;
  const row = (over: Record<string, unknown> = {}) => ({
    id: 'i1',
    timetable_id: 't1',
    registration_id: 'r1',
    incident_kind: 'suspected_copying',
    incident_status: 'suspected',
    reason: 'saw notes',
    created_at: new Date('2026-01-01T00:00:00Z'),
    ...over,
  });

  it('refuses a school-scoped caller', async () => {
    const { prisma, svc } = make();
    await expect(svc.recordIncident(scoped, dto)).rejects.toBeDefined();
    await expect(svc.listIncidents(scoped, 't1')).rejects.toBeDefined();
    expect(
      prisma.university_exam_integrity_incidents.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('is not found for a foreign slot or registration, before any write', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_timetable.findFirst.mockResolvedValueOnce(null);
    await expect(svc.recordIncident(ctx, dto)).rejects.toThrow(
      'Exam timetable slot not found for tenant',
    );
    prisma.university_exam_timetable.findFirst.mockResolvedValueOnce({
      id: 't1',
    });
    prisma.university_exam_registrations.findFirst.mockResolvedValueOnce(null);
    await expect(svc.recordIncident(ctx, dto)).rejects.toThrow(
      'Exam registration not found for tenant',
    );
    expect(prisma.university_exam_registrations.findFirst).toHaveBeenCalledWith(
      {
        where: { id: 'r1', tenant_id: TENANT },
        select: { id: true },
      },
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('writes the incident and its evidence partition in one transaction', async () => {
    const { prisma, tx, svc } = make();
    prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
      null,
    );
    prisma.university_exam_timetable.findFirst.mockResolvedValue({ id: 't1' });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: 'r1',
    });
    tx.university_exam_integrity_incidents.create.mockResolvedValue(row());
    await svc.recordIncident(ctx, {
      ...(dto as object),
      evidence_ref: ' ref-1 ',
    } as never);
    expect(tx.university_exam_integrity_evidence.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        incident_id: 'i1',
        evidence_ref: 'ref-1',
        custodian: USER,
        recorded_by: USER,
        intent_id: 'in-1',
      },
    });
    tx.university_exam_integrity_evidence.create.mockClear();
    await svc.recordIncident(ctx, dto);
    expect(tx.university_exam_integrity_evidence.create).not.toHaveBeenCalled();
  });

  it('replays a matching intent without writing and conflicts on a different incident', async () => {
    const { prisma, tx, svc } = make();
    prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
      row(),
    );
    await expect(svc.recordIncident(ctx, dto)).resolves.toBeDefined();
    expect(
      tx.university_exam_integrity_incidents.create,
    ).not.toHaveBeenCalled();
    for (const over of [
      { timetable_id: 'x' },
      { registration_id: 'x' },
      { incident_kind: 'other' },
    ]) {
      prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
        row(over),
      );
      await expect(svc.recordIncident(ctx, dto)).rejects.toThrow(
        'another integrity incident',
      );
    }
  });

  it('resolves a P2002 race to the winner, rethrows when none or non-duplicate', async () => {
    const { prisma, tx, svc } = make();
    prisma.university_exam_timetable.findFirst.mockResolvedValue({ id: 't1' });
    prisma.university_exam_registrations.findFirst.mockResolvedValue({
      id: 'r1',
    });
    tx.university_exam_integrity_incidents.create.mockRejectedValue({
      code: 'P2002',
    });
    prisma.university_exam_integrity_incidents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row());
    await expect(svc.recordIncident(ctx, dto)).resolves.toBeDefined();
    prisma.university_exam_integrity_incidents.findFirst.mockResolvedValue(
      null,
    );
    await expect(svc.recordIncident(ctx, dto)).rejects.toEqual({
      code: 'P2002',
    });
    tx.university_exam_integrity_incidents.create.mockRejectedValue(
      new Error('boom'),
    );
    await expect(svc.recordIncident(ctx, dto)).rejects.toThrow('boom');
  });

  describe('listIncidents', () => {
    it('is not found for a foreign slot', async () => {
      const { prisma, svc } = make();
      prisma.university_exam_timetable.findFirst.mockResolvedValue(null);
      await expect(svc.listIncidents(ctx, 't1')).rejects.toThrow(
        'Exam timetable slot not found for tenant',
      );
      expect(
        prisma.university_exam_integrity_incidents.findMany,
      ).not.toHaveBeenCalled();
    });

    it('is tenant+slot scoped and clamps the page size to 1..100', async () => {
      const { prisma, svc } = make();
      prisma.university_exam_timetable.findFirst.mockResolvedValue({
        id: 't1',
      });
      prisma.university_exam_integrity_incidents.findMany.mockResolvedValue([
        row(),
      ]);
      await expect(svc.listIncidents(ctx, 't1')).resolves.toHaveLength(1);
      const take = () =>
        prisma.university_exam_integrity_incidents.findMany.mock.calls.at(-1)[0]
          .take;
      expect(take()).toBe(25);
      await svc.listIncidents(ctx, 't1', 5000);
      expect(take()).toBe(100);
      await svc.listIncidents(ctx, 't1', -3);
      expect(take()).toBe(1);
      expect(
        prisma.university_exam_integrity_incidents.findMany.mock.calls[0][0]
          .where,
      ).toEqual({ tenant_id: TENANT, timetable_id: 't1' });
    });
  });
});

describe('UniversityExamVenueEvidenceService', () => {
  const make = () => {
    const prisma = {
      university_exam_venues: { findFirst: jest.fn() },
      university_exam_venue_evidence: {
        findFirst: jest.fn(),
        create: jest.fn(),
        updateMany: jest.fn(),
      },
    };
    return {
      prisma,
      svc: new UniversityExamVenueEvidenceService(prisma as never),
    };
  };
  const dto = {
    intent_id: 'in-1',
    evidence_kind: 'fire_cert',
    evidence_ref: ' ref-1 ',
    valid_from: '2026-01-01T00:00:00Z',
    valid_until: '2026-12-31T00:00:00Z',
  } as never;

  it('refuses a school-scoped caller', async () => {
    const { prisma, svc } = make();
    await expect(svc.recordEvidence(scoped, 'v1', dto)).rejects.toBeDefined();
    await expect(svc.withdrawEvidence(scoped, 'e1')).rejects.toBeDefined();
    expect(prisma.university_exam_venues.findFirst).not.toHaveBeenCalled();
  });

  it('refuses an empty or inverted validity window before reading', async () => {
    const { prisma, svc } = make();
    for (const valid_until of [
      '2026-01-01T00:00:00Z',
      '2025-01-01T00:00:00Z',
    ]) {
      await expect(
        svc.recordEvidence(ctx, 'v1', {
          ...(dto as object),
          valid_until,
        } as never),
      ).rejects.toThrow('valid_until must be after valid_from');
    }
    expect(prisma.university_exam_venues.findFirst).not.toHaveBeenCalled();
  });

  it('is not found for a venue outside the tenant', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_venues.findFirst.mockResolvedValue(null);
    await expect(svc.recordEvidence(ctx, 'v1', dto)).rejects.toThrow(
      'Exam venue not found for this tenant',
    );
    expect(prisma.university_exam_venues.findFirst).toHaveBeenCalledWith({
      where: { id: 'v1', tenant_id: TENANT },
      select: { id: true },
    });
  });

  it('creates trimmed evidence for the venue', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_venues.findFirst.mockResolvedValue({ id: 'v1' });
    prisma.university_exam_venue_evidence.findFirst.mockResolvedValue(null);
    prisma.university_exam_venue_evidence.create.mockResolvedValue({
      id: 'e1',
    });
    await svc.recordEvidence(ctx, 'v1', dto);
    expect(
      prisma.university_exam_venue_evidence.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: TENANT,
      exam_venue_id: 'v1',
      evidence_ref: 'ref-1',
      recorded_by: USER,
      intent_id: 'in-1',
    });
  });

  it('replays an identical intent and conflicts on any differing field', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_venues.findFirst.mockResolvedValue({ id: 'v1' });
    const same = {
      exam_venue_id: 'v1',
      evidence_kind: 'fire_cert',
      evidence_ref: 'ref-1',
    };
    prisma.university_exam_venue_evidence.findFirst.mockResolvedValue(same);
    await expect(svc.recordEvidence(ctx, 'v1', dto)).resolves.toBe(same);
    for (const over of [
      { exam_venue_id: 'v2' },
      { evidence_kind: 'other' },
      { evidence_ref: 'other' },
    ]) {
      prisma.university_exam_venue_evidence.findFirst.mockResolvedValue({
        ...same,
        ...over,
      });
      await expect(svc.recordEvidence(ctx, 'v1', dto)).rejects.toThrow(
        'intent_id was already used for other evidence',
      );
    }
  });

  it('resolves a P2002 race, rethrowing when there is no winner or another error', async () => {
    const { prisma, svc } = make();
    prisma.university_exam_venues.findFirst.mockResolvedValue({ id: 'v1' });
    const winner = {
      exam_venue_id: 'v1',
      evidence_kind: 'fire_cert',
      evidence_ref: 'ref-1',
    };
    prisma.university_exam_venue_evidence.create.mockRejectedValue({
      code: 'P2002',
    });
    prisma.university_exam_venue_evidence.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(svc.recordEvidence(ctx, 'v1', dto)).resolves.toBe(winner);
    prisma.university_exam_venue_evidence.findFirst.mockResolvedValue(null);
    await expect(svc.recordEvidence(ctx, 'v1', dto)).rejects.toEqual({
      code: 'P2002',
    });
    prisma.university_exam_venue_evidence.create.mockRejectedValue(
      new Error('x'),
    );
    await expect(svc.recordEvidence(ctx, 'v1', dto)).rejects.toThrow('x');
  });

  describe('withdrawEvidence', () => {
    it('withdraws only live evidence of this tenant', async () => {
      const { prisma, svc } = make();
      prisma.university_exam_venue_evidence.updateMany.mockResolvedValue({
        count: 1,
      });
      await expect(svc.withdrawEvidence(ctx, 'e1')).resolves.toEqual({
        id: 'e1',
        withdrawn: true,
      });
      expect(
        prisma.university_exam_venue_evidence.updateMany,
      ).toHaveBeenCalledWith({
        where: { id: 'e1', tenant_id: TENANT, withdrawn_at: null },
        data: { withdrawn_at: expect.any(Date) },
      });
    });
    it('conflicts when missing, foreign or already withdrawn', async () => {
      const { prisma, svc } = make();
      prisma.university_exam_venue_evidence.updateMany.mockResolvedValue({
        count: 0,
      });
      await expect(svc.withdrawEvidence(ctx, 'e1')).rejects.toThrow(
        'Evidence was not found or is already withdrawn',
      );
    });
  });
});
