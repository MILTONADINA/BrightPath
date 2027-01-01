/**
 * Feature 77 FR-025 to FR-028: the research family activation lifecycle, owned
 * by the school-named research catalogue approver.
 */
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { loadActivatedFamilies } from '../university-research-authority.helper';
import {
  ResearchCatalogueApproverPort,
  UnboundResearchCatalogueApprover,
  type ResearchCatalogueApproverDecision,
} from './research-catalogue-approver.port';
import { ResearchCatalogueService } from './research-catalogue.service';
import {
  APPROVER,
  FakeDb,
  OTHER_SCHOOL,
  OTHER_TENANT,
  SCHOOL,
  TENANT,
  intent,
} from './research-catalogue.spec-helper';

jest.mock('../../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn(() => Promise.resolve({})),
}));

const ACTOR = {
  tenantId: TENANT,
  userId: APPROVER,
  sessionId: 'session',
};
const FAMILY = 'BP-RESEARCH-001';
const activation = (n: number, version = '2027.1') => ({
  family: FAMILY,
  profile_version: version,
  reason: 'Board resolution 4',
  intent_id: intent(n),
});
const revocation = (n: number) => ({
  reason: 'Board withdrew the family',
  intent_id: intent(n),
});

interface View {
  id: string;
  live: boolean;
  activated_at: Date;
  activated_by: string | null;
  reason: string | null;
  revoked_at: Date | null;
  revoked_by: string | null;
  revoke_reason: string | null;
}
interface Page {
  items: View[];
  limit: number;
  next_cursor: string | null;
  pagination: string;
}

describe('feature 77 research catalogue lifecycle', () => {
  let db: FakeDb;
  let decision: jest.Mock;
  let service: ResearchCatalogueService;

  const answer = (value: ResearchCatalogueApproverDecision) =>
    decision.mockResolvedValue(value);
  const build = (approver: ResearchCatalogueApproverPort) =>
    new ResearchCatalogueService(db as never, approver);
  const activate = async (n: number, version?: string, school = SCHOOL) => {
    const dto = activation(n, version);
    if (
      !db.drafts.some(
        (row) =>
          row.organization_id === school &&
          row.profile_version === dto.profile_version,
      )
    ) {
      db.drafts.push({
        id: intent(100 + db.drafts.length),
        tenant_id: TENANT,
        organization_id: school,
        family: FAMILY,
        profile_version: dto.profile_version,
        drafted_by: intent(91),
      });
    }
    return (await service.activate(ACTOR, school, dto)) as View;
  };
  const revoke = async (id: string, n: number, school = SCHOOL) =>
    (await service.revoke(ACTOR, school, id, revocation(n))) as View;
  const list = async (query: object = {}) =>
    (await service.list(ACTOR, SCHOOL, query)) as Page;
  const activeFamilies = () =>
    loadActivatedFamilies(
      db as never,
      { tenantId: TENANT, organizationId: SCHOOL } as never,
      db.now,
    );
  const status = (code: string, statusCode: number) => ({
    status: statusCode,
    response: expect.objectContaining({ code }),
  });

  beforeEach(() => {
    jest.mocked(writeAuditWithFact).mockClear();
    db = new FakeDb();
    decision = jest.fn().mockResolvedValue('NAMED_APPROVER');
    service = build({
      decision,
      requireNamedApproverForWork: jest.fn().mockResolvedValue(undefined),
    });
  });

  describe('FR-025 only the school-named approver', () => {
    const everyOperation = [
      () => service.list(ACTOR, SCHOOL, {}),
      () => service.activate(ACTOR, SCHOOL, activation(1)),
      () => service.revoke(ACTOR, SCHOOL, intent(9), revocation(2)),
    ];
    const refusedWithNothingWritten = async () => {
      for (const operation of everyOperation) {
        await expect(operation()).rejects.toMatchObject(
          status('RESEARCH.AUTHORITY.MISSING', 403),
        );
      }
      expect(db.activations).toEqual([]);
      expect(db.revocations).toEqual([]);
      expect(writeAuditWithFact).not.toHaveBeenCalled();
    };

    it('refuses activate, revoke and list for anyone not named, writing nothing', async () => {
      answer('APPROVER_NOT_NAMED');
      await refusedWithNothingWritten();
    });

    it('refuses every operation while no approver adapter is bound', async () => {
      service = build(new UnboundResearchCatalogueApprover());
      await refusedWithNothingWritten();
    });

    it('says that nobody is named yet', async () => {
      answer('APPROVER_NOT_NAMED_YET');
      await expect(activate(1)).rejects.toThrow(/No approver named yet/);
    });

    it('asks about this school, the catalogue family and the caller, on the write transaction', async () => {
      await activate(1);
      expect(decision).toHaveBeenCalledWith(
        SCHOOL,
        'university.research_catalogue',
        APPROVER,
        db,
      );
    });
  });

  describe('FR-026 explicit, single and replay-safe activation', () => {
    it('starts at the database clock and records the actor, reason and intent', async () => {
      const view = await activate(1);
      expect(view).toMatchObject({
        live: true,
        activated_at: db.now,
        activated_by: APPROVER,
        reason: 'Board resolution 4',
        revoked_at: null,
      });
      expect(db.activations).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          family: FAMILY,
          profile_version: '2027.1',
          intent_id: intent(1),
        }),
      ]);
      expect(db.$executeRaw).toHaveBeenCalled();
    });

    it('answers a repeated intent with the first result', async () => {
      const first = await activate(1);
      await expect(activate(1)).resolves.toMatchObject({ id: first.id });
      expect(db.activations).toHaveLength(1);
      expect(writeAuditWithFact).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['another profile version', '2027.2', SCHOOL],
      ['another school', '2027.1', OTHER_SCHOOL],
    ])('refuses the same intent for %s', async (_what, version, school) => {
      await activate(1);
      await expect(activate(1, version, school)).rejects.toMatchObject(
        status('RESEARCH.INTENT.CONFLICT', 409),
      );
      expect(db.activations).toHaveLength(1);
    });

    it('refuses a second live activation of the family', async () => {
      await activate(1);
      await expect(activate(2, '2027.2')).rejects.toMatchObject(
        status('RESEARCH.VERSION.CONFLICT', 409),
      );
      expect(db.activations).toHaveLength(1);
    });

    it('refuses a profile version used before, even once revoked', async () => {
      const first = await activate(1);
      await revoke(first.id, 2);
      await expect(activate(3)).rejects.toMatchObject(
        status('RESEARCH.VERSION.CONFLICT', 409),
      );
    });

    it('activates a new profile version after a revocation', async () => {
      const first = await activate(1);
      await revoke(first.id, 2);
      await expect(activate(3, '2027.2')).resolves.toMatchObject({
        live: true,
      });
      await expect(activeFamilies()).resolves.toEqual([FAMILY]);
    });

    it('leaves another school free to activate the same family', async () => {
      await activate(1);
      await expect(activate(2, '2027.1', OTHER_SCHOOL)).resolves.toMatchObject({
        live: true,
      });
    });
  });

  describe('FR-027 revocation by append', () => {
    it('appends a revocation, rewrites nothing, and the family reads inactive', async () => {
      const first = await activate(1);
      await expect(activeFamilies()).resolves.toEqual([FAMILY]);
      const stored = { ...db.activations[0] };

      const view = await revoke(first.id, 2);

      expect(view).toMatchObject({
        live: false,
        revoked_at: db.now,
        revoked_by: APPROVER,
        revoke_reason: 'Board withdrew the family',
      });
      expect(db.activations[0]).toEqual(stored);
      expect(db.revocations).toEqual([
        expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          activation_id: first.id,
        }),
      ]);
      await expect(activeFamilies()).resolves.toEqual([]);
    });

    it('revokes once: the same intent replays and another one conflicts', async () => {
      const first = await activate(1);
      await revoke(first.id, 2);
      await expect(revoke(first.id, 2)).resolves.toMatchObject({
        live: false,
      });
      await expect(revoke(first.id, 3)).rejects.toMatchObject(
        status('RESEARCH.VERSION.CONFLICT', 409),
      );
      expect(db.revocations).toHaveLength(1);
    });

    it('refuses a revocation intent reused for another activation', async () => {
      const first = await activate(1);
      await revoke(first.id, 2);
      const second = await activate(3, '2027.2');
      await expect(revoke(second.id, 2)).rejects.toMatchObject(
        status('RESEARCH.INTENT.CONFLICT', 409),
      );
    });

    it('does not find another school or tenant activation', async () => {
      const first = await activate(1);
      await expect(revoke(first.id, 2, OTHER_SCHOOL)).rejects.toMatchObject(
        status('RESOURCE.NOT_FOUND', 404),
      );
      db.activations[0].tenant_id = OTHER_TENANT;
      await expect(revoke(first.id, 3)).rejects.toMatchObject(
        status('RESOURCE.NOT_FOUND', 404),
      );
      expect(db.revocations).toEqual([]);
    });

    it('keeps a row already ended by revoked_at ended', async () => {
      const first = await activate(1);
      db.activations[0].revoked_at = new Date('2027-01-03T00:00:00.000Z');
      await expect(revoke(first.id, 2)).rejects.toMatchObject(
        status('RESEARCH.VERSION.CONFLICT', 409),
      );
      await expect(list()).resolves.toMatchObject({
        items: [expect.objectContaining({ live: false })],
      });
    });
  });

  describe('FR-028 scoped, paged and audited history', () => {
    it('lists only this tenant and school, newest first, one page at a time', async () => {
      const older = await activate(1);
      await revoke(older.id, 2);
      db.now = new Date('2027-02-01T08:00:00.000Z');
      const newer = await activate(3, '2027.2');
      await activate(4, '2027.1', OTHER_SCHOOL);
      db.activations.push({
        ...db.activations[0],
        id: intent(99),
        tenant_id: OTHER_TENANT,
      });

      const first = await list({ limit: 1 });
      expect(first).toMatchObject({
        pagination: 'LIVE_KEYSET',
        limit: 1,
        next_cursor: newer.id,
      });
      expect(first.items.map((row) => row.id)).toEqual([newer.id]);
      const second = await list({ limit: 1, cursor: newer.id });
      expect(second.next_cursor).toBeNull();
      expect(second.items.map((row) => row.id)).toEqual([older.id]);
      await expect(list()).resolves.toMatchObject({ limit: 100 });
    });

    it('does not page from a cursor outside the school', async () => {
      const other = await activate(1, '2027.1', OTHER_SCHOOL);
      await expect(list({ cursor: other.id })).rejects.toMatchObject(
        status('RESOURCE.NOT_FOUND', 404),
      );
    });

    it('writes one audit row per change, in the school, on the same transaction', async () => {
      const first = await activate(1);
      await revoke(first.id, 2);
      expect(
        jest
          .mocked(writeAuditWithFact)
          .mock.calls.map(([tx, args]) => [
            tx,
            args.data.action,
            args.data.school_id,
            args.data.tenant_id,
            args.data.user_id,
          ]),
      ).toEqual([
        [db, 'research.family.activated', SCHOOL, TENANT, APPROVER],
        [db, 'research.family.revoked', SCHOOL, TENANT, APPROVER],
      ]);
    });
  });
});
