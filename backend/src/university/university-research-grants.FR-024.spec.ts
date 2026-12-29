import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  universityTestContext,
  universityTestRequest,
} from './university-test-context.spec-helper';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchGrantsController } from './university-research-grants.controller';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import {
  dataGrantRow,
  fakeResearchPrisma,
  issueCapability,
  matches,
  projectRow,
  type FakeResearchPrisma,
} from './research-grant-fake-prisma.spec-helper';

/**
 * Feature 77 FR-024 on all three research data grant routes, against a fake
 * Prisma that applies the tenant, school and resource predicates the code
 * sends: right school succeeds; sibling school and other tenant answer 404;
 * no research.grant.issue capability, a self-grant, an expired or revoked
 * capability or data grant are refused; revocation takes effect on the next
 * request; impersonation is refused on every route.
 */
const TENANT = 'tenant-1';
const OTHER_TENANT = 'tenant-2';
const ORG = 'org-a';
const SIBLING = 'org-b';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const SIBLING_PROJECT = '22222222-2222-4222-8222-222222222222';
const FOREIGN_PROJECT = '33333333-3333-4333-8333-333333333333';
const ISSUER = 'user-issuer';
const HOLDER = 'user-holder';
const ISSUER_CTX = universityTestContext(TENANT, ISSUER, 'registrar', ORG);
const HOLDER_CTX = universityTestContext(TENANT, HOLDER, 'lecturer', ORG);
const intent = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const code = (e: unknown) => (e as DomainException).code;
// FR-024: valid_to is mandatory; the default is one day after the call.
const issue = (
  validTo: string = new Date(Date.now() + 86_400_000).toISOString(),
) => ({
  intent_id: intent(1),
  holder_user_id: HOLDER,
  purpose: 'participant_data' as const,
  valid_to: validTo,
});

describe('FR-024 research data grant routes (issue, revoke, participant-data check)', () => {
  let db: FakeResearchPrisma;
  let service: UniversityResearchGrantsService;

  beforeEach(async () => {
    db = fakeResearchPrisma();
    db.research_projects.rows.push(
      projectRow(PROJECT, TENANT, ORG),
      projectRow(SIBLING_PROJECT, TENANT, SIBLING),
      projectRow(FOREIGN_PROJECT, OTHER_TENANT, ORG),
    );
    db.research_capability_grants.rows.push(
      issueCapability(TENANT, ORG, ISSUER),
      issueCapability(TENANT, SIBLING, ISSUER),
      issueCapability(OTHER_TENANT, ORG, ISSUER),
    );
    db.user_roles.rows.push(
      {
        id: 'r-1',
        user_id: HOLDER,
        tenant_id: TENANT,
        organization_id: ORG,
        role: 'lecturer',
      },
      {
        id: 'r-2',
        user_id: ISSUER,
        tenant_id: TENANT,
        organization_id: ORG,
        role: 'registrar',
      },
    );
    const module = await Test.createTestingModule({
      providers: [
        UniversityResearchGrantsService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: db },
      ],
    }).compile();
    service = module.get(UniversityResearchGrantsService);
  });

  const audits = (action: string) =>
    db.audit_logs.rows.filter((r) => r.action === action);
  const refused = (p: Promise<unknown>) =>
    p.then(
      () => null,
      (e: unknown) => e,
    );

  describe('POST :id/grants', () => {
    it('right school: stores one tenant- and school-scoped grant and audits it', async () => {
      const grant = await service.createGrant(ISSUER_CTX, PROJECT, issue());
      expect(grant).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        holder_user_id: HOLDER,
        granted_by: ISSUER,
        valid_to: expect.any(Date),
      });
      expect(db.research_data_grants.rows).toHaveLength(1);
      expect(audits('research.grant.created')).toHaveLength(1);
    });

    it.each([
      ['sibling school', SIBLING_PROJECT],
      ['other tenant', FOREIGN_PROJECT],
    ])('%s project: 404 and nothing written', async (_label, projectId) => {
      const error = await refused(
        service.createGrant(ISSUER_CTX, projectId, issue()),
      );
      expect(error).toBeInstanceOf(NotFoundException);
      expect(db.research_data_grants.rows).toHaveLength(0);
    });

    it('no research.grant.issue capability: refused before any grant read', async () => {
      db.research_capability_grants.rows.splice(0);
      const error = await refused(
        service.createGrant(ISSUER_CTX, PROJECT, issue()),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
      expect(db.research_data_grants.findFirst).not.toHaveBeenCalled();
      expect(audits('research.authority.denied')).toHaveLength(1);
    });

    it.each([
      ['expired', { valid_to: new Date(Date.now() - 1000) }],
      ['revoked', { revoked_at: new Date(Date.now() - 1000) }],
    ])('%s research.grant.issue capability: refused', async (_label, over) => {
      Object.assign(db.research_capability_grants.rows[0], over);
      const error = await refused(
        service.createGrant(ISSUER_CTX, PROJECT, issue()),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
      expect(db.research_data_grants.rows).toHaveLength(0);
    });

    it('self-grant: refused as a conflict of interest, audited, nothing written', async () => {
      const error = await refused(
        service.createGrant(ISSUER_CTX, PROJECT, {
          ...issue(),
          holder_user_id: ISSUER,
        }),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_CONFLICT_OF_INTEREST);
      expect(db.research_data_grants.rows).toHaveLength(0);
      expect(audits('research.grant.denied')).toHaveLength(1);
    });

    it("an issuer's own id in capitals is the same self-grant: refused and audited, nothing stored", async () => {
      // The real user_id columns are uuid: they match an id in any letter case.
      db.user_roles.findFirst.mockImplementation(({ where } = {}) =>
        Promise.resolve(
          db.user_roles.rows.find((row) =>
            matches(row, {
              ...where,
              user_id: String(where?.user_id).toLowerCase(),
            }),
          ) ?? null,
        ),
      );
      const error = await refused(
        service.createGrant(ISSUER_CTX, PROJECT, {
          ...issue(),
          holder_user_id: ISSUER.toUpperCase(),
        }),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_CONFLICT_OF_INTEREST);
      expect(db.research_data_grants.rows).toHaveLength(0);
      expect(audits('research.grant.denied')).toHaveLength(1);
    });

    describe('holder validation (FR-024: a member of the same tenant covering the school)', () => {
      const holderRefusal = async (holderId: string) => {
        const error = await refused(
          service.createGrant(ISSUER_CTX, PROJECT, {
            ...issue(),
            holder_user_id: holderId,
          }),
        );
        return error;
      };
      const refusalBody = (error: unknown) => {
        const e = error as DomainException;
        return JSON.stringify({
          code: e.code,
          message: e.message,
          status: e.getStatus(),
        });
      };

      it('a tenant-wide member of the same tenant may hold a grant', async () => {
        db.user_roles.rows.push({
          id: 'r-3',
          user_id: 'user-wide',
          tenant_id: TENANT,
          organization_id: null,
          role: 'admin',
        });
        await expect(
          service.createGrant(ISSUER_CTX, PROJECT, {
            ...issue(),
            holder_user_id: 'user-wide',
          }),
        ).resolves.toMatchObject({ holder_user_id: 'user-wide' });
      });

      it('an unknown holder, another tenant and a sibling-school-only member get one identical 404', async () => {
        db.user_roles.rows.push(
          {
            id: 'r-4',
            user_id: 'user-foreign',
            tenant_id: OTHER_TENANT,
            organization_id: ORG,
            role: 'lecturer',
          },
          {
            id: 'r-5',
            user_id: 'user-sibling',
            tenant_id: TENANT,
            organization_id: SIBLING,
            role: 'lecturer',
          },
        );
        const bodies: string[] = [];
        for (const holderId of [
          'user-unknown',
          'user-foreign',
          'user-sibling',
        ]) {
          const error = await holderRefusal(holderId);
          expect(code(error)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
          bodies.push(refusalBody(error));
        }
        expect(new Set(bodies).size).toBe(1);
        expect(db.research_data_grants.rows).toHaveLength(0);
        const denials = audits('research.grant.denied');
        expect(denials).toHaveLength(3);
        for (const d of denials) {
          expect(d).toMatchObject({
            resource_id: null,
            school_id: ORG,
            changes: { reason: 'HOLDER_NOT_ELIGIBLE' },
          });
          expect(JSON.stringify(d)).not.toMatch(
            /user-(unknown|foreign|sibling)/,
          );
        }
      });

      it('the holder is checked before any grant is read or written', async () => {
        await holderRefusal('user-unknown');
        expect(db.research_data_grants.findFirst).not.toHaveBeenCalled();
        expect(db.$transaction).not.toHaveBeenCalled();
      });
    });

    it('stores an issuer-set future valid_to and refuses one that is not in the future', async () => {
      const future = new Date(Date.now() + 3_600_000).toISOString();
      const grant = await service.createGrant(
        ISSUER_CTX,
        PROJECT,
        issue(future),
      );
      expect((grant.valid_to as Date).toISOString()).toBe(future);
      const past = new Date(Date.now() - 1000).toISOString();
      const error = await refused(
        service.createGrant(ISSUER_CTX, PROJECT, {
          ...issue(past),
          intent_id: intent(2),
        }),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_INTERVAL_INVALID);
      expect(db.research_data_grants.rows).toHaveLength(1);
    });

    it('a replayed intent with a different valid_to is an intent conflict', async () => {
      await service.createGrant(ISSUER_CTX, PROJECT, issue());
      const later = new Date(Date.now() + 3_600_000).toISOString();
      const error = await refused(
        service.createGrant(ISSUER_CTX, PROJECT, issue(later)),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_INTENT_CONFLICT);
    });

    it('an expired grant is closed, never reused, and a new grant is issued', async () => {
      const expired = dataGrantRow({
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        holder_user_id: HOLDER,
        valid_to: new Date(Date.now() - 1000),
      });
      db.research_data_grants.rows.push(expired);
      const fresh = await service.createGrant(ISSUER_CTX, PROJECT, issue());
      expect(fresh.id).not.toBe(expired.id);
      expect(expired.active).toBe(false);
      expect(expired.revoked_at).toBeNull();
    });
  });

  describe('POST :id/grants/:grantId/revoke', () => {
    const seedGrant = (over: Record<string, unknown> = {}) => {
      const row = dataGrantRow({
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        holder_user_id: HOLDER,
        ...over,
      });
      db.research_data_grants.rows.push(row);
      return row;
    };
    const revoke = (grantId: string, n = 9, projectId = PROJECT) =>
      service.revokeGrant(ISSUER_CTX, projectId, grantId, {
        intent_id: intent(n),
      });

    it('right school: revokes, audits, and the holder is refused on the next request', async () => {
      const grant = seedGrant();
      await expect(
        service.participantDataAccess(HOLDER_CTX, PROJECT),
      ).resolves.toMatchObject({
        access: 'granted',
      });
      const revoked = await revoke(grant.id as string);
      expect(revoked).toMatchObject({
        id: grant.id,
        active: false,
        revoked_by: ISSUER,
        revoke_intent_id: intent(9),
      });
      expect(revoked.revoked_at).toBeInstanceOf(Date);
      const audit = audits('research.grant.revoked');
      expect(audit).toHaveLength(1);
      expect(audit[0]).toMatchObject({
        resource_id: grant.id,
        school_id: ORG,
        tenant_id: TENANT,
      });
      expect(JSON.stringify(audit[0])).not.toContain(HOLDER);
      const error = await refused(
        service.participantDataAccess(HOLDER_CTX, PROJECT),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
    });

    it('replays the same revoke intent and refuses a second revocation under another intent', async () => {
      const grant = seedGrant();
      const first = await revoke(grant.id as string);
      await expect(revoke(grant.id as string)).resolves.toEqual(first);
      expect(code(await refused(revoke(grant.id as string, 10)))).toBe(
        ErrorCode.RESEARCH_INTENT_CONFLICT,
      );
      expect(audits('research.grant.revoked')).toHaveLength(1);
    });

    it.each([
      ['sibling school', { organization_id: SIBLING }],
      ['other tenant', { tenant_id: OTHER_TENANT }],
      ['another project', { project_id: SIBLING_PROJECT }],
    ])('a grant filed under a %s: 404, unchanged', async (_label, over) => {
      const grant = seedGrant(over);
      const error = await refused(revoke(grant.id as string));
      expect(code(error)).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(grant.active).toBe(true);
      expect(grant.revoked_at).toBeNull();
    });

    it.each([
      ['sibling school', SIBLING_PROJECT],
      ['other tenant', FOREIGN_PROJECT],
    ])(
      '%s project: 404 before the grant is read',
      async (_label, projectId) => {
        const grant = seedGrant();
        const error = await refused(revoke(grant.id as string, 9, projectId));
        expect(error).toBeInstanceOf(NotFoundException);
        expect(db.research_data_grants.findFirst).not.toHaveBeenCalled();
        expect(grant.active).toBe(true);
      },
    );

    it('no research.grant.issue capability: refused, grant unchanged', async () => {
      const grant = seedGrant();
      db.research_capability_grants.rows.splice(0);
      const error = await refused(revoke(grant.id as string));
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
      expect(grant.active).toBe(true);
      expect(db.research_data_grants.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      ['expired', { valid_to: new Date(Date.now() - 1000) }],
      ['revoked', { revoked_at: new Date(Date.now() - 1000) }],
    ])('%s research.grant.issue capability: refused', async (_label, over) => {
      const grant = seedGrant();
      Object.assign(db.research_capability_grants.rows[0], over);
      const error = await refused(revoke(grant.id as string));
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
      expect(grant.active).toBe(true);
    });
  });

  describe('GET :id/participant-data/access', () => {
    const seed = (over: Record<string, unknown> = {}) =>
      db.research_data_grants.rows.push(
        dataGrantRow({
          tenant_id: TENANT,
          organization_id: ORG,
          project_id: PROJECT,
          holder_user_id: HOLDER,
          ...over,
        }),
      );

    it('right school: a current participant_data grant answers granted', async () => {
      seed({ valid_to: new Date(Date.now() + 3_600_000) });
      await expect(
        service.participantDataAccess(HOLDER_CTX, PROJECT),
      ).resolves.toEqual({
        project_id: PROJECT,
        purpose: 'participant_data',
        access: 'granted',
      });
    });

    it.each([
      ['expired', { valid_to: new Date(Date.now() - 1000) }],
      [
        'revoked',
        {
          active: false,
          revoked_at: new Date(),
          revoked_by: ISSUER,
          revoke_intent_id: intent(3),
        },
      ],
      ['inactive', { active: false }],
      ['sibling-school', { organization_id: SIBLING }],
      ['other-tenant', { tenant_id: OTHER_TENANT }],
      ['draft_access only', { purpose: 'draft_access' }],
    ])('an %s grant is refused', async (_label, over) => {
      seed(over);
      const error = await refused(
        service.participantDataAccess(HOLDER_CTX, PROJECT),
      );
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
    });

    it.each([
      ['sibling school', SIBLING_PROJECT],
      ['other tenant', FOREIGN_PROJECT],
    ])('%s project: 404', async (_label, projectId) => {
      seed({ project_id: projectId });
      const error = await refused(
        service.participantDataAccess(HOLDER_CTX, projectId),
      );
      expect(error).toBeInstanceOf(NotFoundException);
    });
  });

  describe('impersonation (feature 05 FR-016) is refused on every route before the service', () => {
    const impersonated = () => {
      const req = universityTestRequest(TENANT, ISSUER, 'registrar', ORG);
      req.user = {
        ...req.user,
        sub: ISSUER,
        actorSub: 'support-agent',
        impersonationSessionId: 'imp-1',
      };
      return req;
    };
    const spies = () => [
      jest.spyOn(service, 'createGrant'),
      jest.spyOn(service, 'revokeGrant'),
      jest.spyOn(service, 'participantDataAccess'),
    ];
    const controller = () => new UniversityResearchGrantsController(service);

    it.each([
      [
        'issue',
        (c: UniversityResearchGrantsController) =>
          c.createGrant(PROJECT, issue(), impersonated()),
      ],
      [
        'revoke',
        (c: UniversityResearchGrantsController) =>
          c.revokeGrant(
            PROJECT,
            PROJECT,
            { intent_id: intent(4) },
            impersonated(),
          ),
      ],
      [
        'participant-data check',
        (c: UniversityResearchGrantsController) =>
          c.participantDataAccess(PROJECT, impersonated()),
      ],
    ])('%s: AUTH.IMPERSONATION.DENIED', (_label, call) => {
      const watched = spies();
      let error: unknown;
      try {
        void call(controller());
      } catch (e) {
        error = e;
      }
      expect(code(error)).toBe(ErrorCode.AUTH_IMPERSONATION_DENIED);
      for (const spy of watched) expect(spy).not.toHaveBeenCalled();
      expect(db.research_capability_grants.findMany).not.toHaveBeenCalled();
      expect(db.research_projects.findFirst).not.toHaveBeenCalled();
    });

    it('a non-impersonated request reaches the service with the caller as subject', async () => {
      const [, revokeSpy] = spies();
      const grant = dataGrantRow({
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        holder_user_id: HOLDER,
      });
      db.research_data_grants.rows.push(grant);
      const req = universityTestRequest(TENANT, ISSUER, 'registrar', ORG);
      await controller().revokeGrant(
        PROJECT,
        grant.id,
        { intent_id: intent(5) },
        req,
      );
      expect(revokeSpy).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: TENANT, userId: ISSUER }),
        PROJECT,
        grant.id,
        { intent_id: intent(5) },
      );
      expect(grant.revoked_by).toBe(ISSUER);
    });
  });
});
