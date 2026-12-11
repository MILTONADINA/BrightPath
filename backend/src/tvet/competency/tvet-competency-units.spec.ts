import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { TvetCompetencyUnitsService } from './tvet-competency-units.service';
import {
  latestTvetUnitVersions,
  loadTvetRuleForUnit,
  toTvetUnitVersionDraft,
  toTvetUnitVersionView,
} from './tvet-competency-units.helper';
import {
  SCHOOL,
  makeTvetPrisma,
  tvetActor,
  tvetRuleDefinition,
  uniqueViolation,
} from './tvet-competency-prisma-mock.spec-helper';

const dto = (over: Record<string, unknown> = {}) =>
  ({
    organization_id: 'org1',
    intent_id: 'i1',
    rule_version_id: 'r1',
    learning_outcomes: ['lo'],
    components: ['theory', 'practical'],
    required_evidence: [
      { component_key: 'theory', evidence_forms: ['written'] },
    ],
    hours: null,
    provenance: { source: 'syllabus', reference: 'ref-1' },
    base_version: null,
    ...over,
  }) as never;

const ruleRow = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  version_no: 1,
  organization_id: 'org1',
  definition: tvetRuleDefinition(),
  ...over,
});

function setup() {
  const prisma = makeTvetPrisma();
  prisma.organizations.findFirst.mockResolvedValue({ id: 'org1' });
  prisma.staff.findFirst.mockResolvedValue({ id: 'staff1' });
  prisma.competency_rule_versions.findFirst.mockResolvedValue(ruleRow());
  prisma.competency_unit_versions.findFirst.mockResolvedValue(null);
  prisma.competency_unit_versions.groupBy.mockResolvedValue([]);
  prisma.competency_unit_versions.create.mockImplementation(
    ({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({
        id: 'uv1',
        ...data,
        organization_id: data.organization_id,
        created_at: new Date(0),
      }),
  );
  prisma.audit_logs.create.mockResolvedValue({});
  return { prisma, svc: new TvetCompetencyUnitsService(prisma) };
}

describe('TvetCompetencyUnitsService capability gate (deny by default)', () => {
  it('refuses create and list for every role while no grant is mapped', async () => {
    const { prisma, svc } = setup();
    await expect(
      svc.createVersion('t1', 'u1', dto(), tvetActor()),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
    });
    await expect(
      svc.listVersions('t1', null, { organization_id: 'org1' }, tvetActor()),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_CAPABILITY_NOT_GRANTED,
    });
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
  });
});

describe('TvetCompetencyUnitsService with the capability granted', () => {
  let granted: jest.SpyInstance;
  beforeEach(() => {
    const caps = require('../../common/capabilities/tvet-competency.capabilities');
    granted = jest
      .spyOn(caps, 'assertTvetCompetencyCapability')
      .mockImplementation(() => undefined);
  });
  afterEach(() => granted.mockRestore());

  it('creates version 1 scoped to the school, with an audit row in the tx', async () => {
    const { prisma, svc } = setup();
    const out = await svc.createVersion('t1', 'u1', dto(), tvetActor());
    expect(prisma.staff.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
    });
    const data = prisma.competency_unit_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      unit_key: 'u1',
      version_no: 1,
      supersedes: null,
      created_by: 'staff1',
      intent_id: 'i1',
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      school_id: 'org1',
      action: 'tvet.competency.unit_version.create',
    });
    // Feature 15 FR-002: the chained audit fact lands in the same transaction.
    const facts = (prisma as never as { audit_facts: { create: jest.Mock } })
      .audit_facts.create.mock.calls;
    expect(facts).toHaveLength(1);
    expect(facts[0][0].data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'org1',
      catalogue_operation_id: 'tvet.competency.unit_version.create',
    });
    expect(out).not.toHaveProperty('request_digest');
    expect(out.state).toBe('draft');
  });

  it('persists declared hours only when the request carries them', async () => {
    const { prisma, svc } = setup();
    await svc.createVersion(
      't1',
      'u1',
      dto({
        hours: [
          {
            component_key: 'theory',
            required: 4,
            unit: 'hours',
            source_rule_version_id: 'r1',
          },
        ],
      }),
      tvetActor(),
    );
    const data = prisma.competency_unit_versions.create.mock.calls[0][0].data;
    expect(data.hours).toEqual([
      {
        componentKey: 'theory',
        required: 4,
        unit: 'hours',
        sourceRuleVersionId: 'r1',
      },
    ]);
  });

  it('supersedes the latest version when the base version matches', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.findFirst
      .mockResolvedValueOnce(null) // replay lookup
      .mockResolvedValueOnce({ id: 'uv0', version_no: 1 });
    await svc.createVersion('t1', 'u1', dto({ base_version: 1 }), tvetActor());
    const data = prisma.competency_unit_versions.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ version_no: 2, supersedes: 'uv0' });
  });

  it('refuses a stale base version', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'uv0', version_no: 2 });
    await expect(
      svc.createVersion('t1', 'u1', dto({ base_version: 1 }), tvetActor()),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_UNIT_VERSION_STALE_BASE,
    });
    expect(prisma.competency_unit_versions.create).not.toHaveBeenCalled();
  });

  it('replays the stored version for the same intent and digest without a new effect', async () => {
    const { prisma, svc } = setup();
    // first call to learn the digest
    await svc.createVersion('t1', 'u1', dto(), tvetActor());
    const stored = prisma.competency_unit_versions.create.mock.calls[0][0]
      .data as Record<string, unknown>;
    prisma.competency_unit_versions.create.mockClear();
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: 'uv1',
      unit_key: 'u1',
      version_no: 1,
      request_digest: stored.request_digest,
    });
    prisma.competency_unit_versions.groupBy.mockResolvedValue([
      { unit_key: 'u1', _max: { version_no: 3 } },
    ]);
    const out = await svc.createVersion('t1', 'u1', dto(), tvetActor());
    expect(prisma.competency_unit_versions.create).not.toHaveBeenCalled();
    expect(out).toMatchObject({ unit_key: 'u1', state: 'superseded' });
    expect(
      prisma.competency_unit_versions.findFirst.mock.calls.at(-1)?.[0].where,
    ).toEqual({
      tenant_id: 't1',
      organization_id: 'org1',
      intent_id: 'i1',
    });
  });

  it('refuses a reused intent bound to a different request', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.findFirst.mockResolvedValue({
      id: 'uv1',
      unit_key: 'u1',
      version_no: 1,
      request_digest: 'different',
    });
    await expect(
      svc.createVersion('t1', 'u1', dto(), tvetActor()),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('maps an unmatched unique violation to a stale-base conflict and rethrows others', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.create.mockRejectedValue(uniqueViolation());
    await expect(
      svc.createVersion('t1', 'u1', dto(), tvetActor()),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_UNIT_VERSION_STALE_BASE,
    });
    const boom = new Error('db down');
    prisma.competency_unit_versions.create.mockRejectedValue(boom);
    await expect(
      svc.createVersion('t1', 'u1', dto(), tvetActor()),
    ).rejects.toBe(boom);
  });

  it('returns the intent winner after a lost unique-violation race', async () => {
    const { prisma, svc } = setup();
    await svc.createVersion('t1', 'u1', dto(), tvetActor());
    const digest = (
      prisma.competency_unit_versions.create.mock.calls[0][0].data as Record<
        string,
        unknown
      >
    ).request_digest;
    prisma.competency_unit_versions.create.mockRejectedValue(uniqueViolation());
    prisma.competency_unit_versions.findFirst
      .mockResolvedValueOnce(null) // pre-check replay
      .mockResolvedValueOnce(null) // latest
      .mockResolvedValueOnce({
        id: 'uvw',
        unit_key: 'u1',
        version_no: 1,
        request_digest: digest,
      });
    const out = await svc.createVersion('t1', 'u1', dto(), tvetActor());
    expect(out).toMatchObject({ id: 'uvw', unit_key: 'u1' });
  });

  it('lists school-scoped pages, clamps the limit and derives superseded state', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.findMany.mockResolvedValue([
      { unit_key: 'u1', version_no: 1, request_digest: 'x' },
      { unit_key: 'u1', version_no: 2, request_digest: 'x' },
    ]);
    prisma.competency_unit_versions.count.mockResolvedValue(2);
    prisma.competency_unit_versions.groupBy.mockResolvedValue([
      { unit_key: 'u1', _max: { version_no: 2 } },
    ]);
    const res = await svc.listVersions(
      't1',
      'u1',
      { organization_id: 'org1', page: 2, limit: 500 },
      tvetActor(),
    );
    const args = prisma.competency_unit_versions.findMany.mock.calls[0][0];
    expect(args.where).toEqual({
      tenant_id: 't1',
      organization_id: 'org1',
      unit_key: 'u1',
    });
    expect(args).toMatchObject({ skip: 100, take: 100 });
    expect(res.data.map((r) => r.state)).toEqual(['superseded', 'draft']);
    expect(res).toMatchObject({ page: 2, limit: 100, total: 2 });
  });

  it('lists across units with default paging and falls back to the row version', async () => {
    const { prisma, svc } = setup();
    prisma.competency_unit_versions.findMany.mockResolvedValue([
      { unit_key: 'u9', version_no: 4, request_digest: 'x' },
    ]);
    prisma.competency_unit_versions.count.mockResolvedValue(1);
    const res = await svc.listVersions(
      't1',
      null,
      { organization_id: 'org1' },
      tvetActor(),
    );
    expect(
      prisma.competency_unit_versions.findMany.mock.calls[0][0].where,
    ).not.toHaveProperty('unit_key');
    expect(res).toMatchObject({ page: 1, limit: 50 });
    expect(res.data[0].state).toBe('draft');
  });
});

describe('tvet competency units helper', () => {
  it('reports a rule of another school as a wrong-school reference (422)', async () => {
    const prisma = makeTvetPrisma();
    prisma.competency_rule_versions.findFirst.mockResolvedValue(
      ruleRow({ organization_id: 'orgX' }),
    );
    await expect(
      loadTvetRuleForUnit(prisma, SCHOOL, 'r1'),
    ).rejects.toMatchObject({
      code: ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE,
    });
    expect(
      prisma.competency_rule_versions.findFirst.mock.calls[0][0].where,
    ).toEqual({ id: 'r1', tenant_id: 't1', approved_at: { not: null } });
  });

  it('is not-found for an unapproved or other-tenant rule', async () => {
    const prisma = makeTvetPrisma();
    prisma.competency_rule_versions.findFirst.mockResolvedValue(null);
    await expect(
      loadTvetRuleForUnit(prisma, SCHOOL, 'r1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('maps the dto to a draft, keeping absent hours/provenance/base null', () => {
    const draft = toTvetUnitVersionDraft(
      'u1',
      dto({ hours: undefined, provenance: undefined, base_version: undefined }),
    );
    expect(draft).toMatchObject({
      unitKey: 'u1',
      hours: null,
      provenance: null,
      baseVersion: null,
      requiredEvidence: [
        { componentKey: 'theory', evidenceForms: ['written'] },
      ],
    });
    const withHours = toTvetUnitVersionDraft(
      'u1',
      dto({
        hours: [
          {
            component_key: 'theory',
            required: 4,
            unit: 'hours',
            source_rule_version_id: 'r1',
          },
        ],
      }),
    );
    expect(withHours.hours).toEqual([
      {
        componentKey: 'theory',
        required: 4,
        unit: 'hours',
        sourceRuleVersionId: 'r1',
      },
    ]);
  });

  it('strips the digest from the public view', () => {
    expect(
      toTvetUnitVersionView(
        { unit_key: 'u', version_no: 1, request_digest: 'd' },
        1,
      ),
    ).toEqual({ unit_key: 'u', version_no: 1, state: 'draft' });
  });

  it('skips the query for no unit keys', async () => {
    const prisma = makeTvetPrisma();
    expect((await latestTvetUnitVersions(prisma, SCHOOL, [])).size).toBe(0);
    expect(prisma.competency_unit_versions.groupBy).not.toHaveBeenCalled();
    prisma.competency_unit_versions.groupBy.mockResolvedValue([
      { unit_key: 'a', _max: { version_no: null } },
    ]);
    const m = await latestTvetUnitVersions(prisma, SCHOOL, ['a']);
    expect(m.get('a')).toBe(0);
  });
});
