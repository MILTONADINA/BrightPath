import {
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { ConductDecisionSupportService } from './conduct-decision-support.service';
import { ConductDecisionSupportController } from './conduct-decision-support.controller';
import { CreateDecisionSupportDto } from '../dto/conduct-decision-support.dto';
import { DisciplinarySanctionsController } from '../disciplinary-sanctions.controller';
import { DisciplinaryService } from '../disciplinary.service';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-016 — no automatic conduct effect; decision support decides nothing.
 * Route-level tests: they drive the real controllers and services and assert
 * the ABSENCE of automation (no write, no effect, no label source), not only
 * the presence of a human path.
 */
function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

const INCIDENT_ID = '11111111-1111-4111-8111-111111111111';
const APPROVER_ID = '22222222-2222-4222-8222-222222222222';

const proposalDto = (): CreateDecisionSupportDto =>
  Object.assign(new CreateDecisionSupportDto(), {
    explanation: 'Severe category with prior allegations',
    source_fields: ['severity_category', 'prior_allegation_count'],
  });

describe('FR-016 no automatic conduct effect (route level)', () => {
  describe('POST decision-support proposal', () => {
    async function build(prisma: object) {
      const moduleRef = await Test.createTestingModule({
        controllers: [ConductDecisionSupportController],
        providers: [
          ConductDecisionSupportService,
          { provide: PrismaService, useValue: prisma },
        ],
      }).compile();
      return moduleRef.get(ConductDecisionSupportController);
    }

    it('returns a proposal that decides nothing and persists nothing', async () => {
      // Only read methods exist on the stub; any write would throw and fail.
      const prisma = {
        // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'principal', organization_id: 'org-1' },
            ]),
        },
        behavior_incidents: {
          findFirst: jest.fn().mockResolvedValue({ student_id: 's1' }),
        },
        students: {
          findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
        },
      };
      const controller = await build(prisma);

      const proposal = await controller.propose(
        INCIDENT_ID,
        proposalDto(),
        requestFor('tenant-1', 'user-1'),
      );

      expect(proposal.decides).toBe(false);
      expect(proposal.automatic).toBe(false);
      expect(proposal.recommendedEffect).toBeNull();
      expect(proposal.visibleTo).toBe('entitled_reviewers');
      expect(prisma.behavior_incidents.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: INCIDENT_ID, tenant_id: 'tenant-1', deleted_at: null },
        }),
      );
    });

    it('denies an incident outside the caller tenant without a student lookup', async () => {
      const prisma = {
        // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'principal', organization_id: 'org-1' },
            ]),
        },
        behavior_incidents: { findFirst: jest.fn().mockResolvedValue(null) },
        students: { findFirst: jest.fn() },
      };
      const controller = await build(prisma);

      await expect(
        controller.propose(
          INCIDENT_ID,
          proposalDto(),
          requestFor('tenant-2', 'user-1'),
        ),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
    });

    const scopedPrisma = (roles: object[]) => ({
      user_roles: { findMany: jest.fn().mockResolvedValue(roles) },
      behavior_incidents: {
        findFirst: jest.fn().mockResolvedValue({ student_id: 's1' }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
      },
    });

    it('CONDUCT-SCOPE-decision-support-B: a school-B reader gets 404 for a school-A case', async () => {
      const prisma = scopedPrisma([
        { role: 'teacher', organization_id: 'org-2' },
      ]);
      const controller = await build(prisma);
      await expect(
        controller.propose(
          INCIDENT_ID,
          proposalDto(),
          requestFor('tenant-1', 'u1'),
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('CONDUCT-SCOPE-decision-support-A: a discipline reader at the case school gets the proposal', async () => {
      const prisma = scopedPrisma([
        { role: 'teacher', organization_id: 'org-1' },
      ]);
      const controller = await build(prisma);
      const proposal = await controller.propose(
        INCIDENT_ID,
        proposalDto(),
        requestFor('tenant-1', 'u1'),
      );
      expect(proposal.decides).toBe(false);
      expect(prisma.user_roles.findMany).toHaveBeenCalled();
    });

    it('refuses a dangerousness label as a source at validation', async () => {
      const bad = plainToInstance(CreateDecisionSupportDto, {
        explanation: 'label',
        source_fields: ['dangerousness_label'],
      });
      expect((await validate(bad)).length).toBeGreaterThan(0);
    });

    it('refuses a risk score as a source at validation', async () => {
      const bad = plainToInstance(CreateDecisionSupportDto, {
        explanation: 'score',
        source_fields: ['risk_score'],
      });
      expect((await validate(bad)).length).toBeGreaterThan(0);
    });

    it('refuses a label that bypasses validation, with a coded 422', async () => {
      const prisma = {
        // CONDUCT-SCOPE: the caller manages/reads discipline at the case school.
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { role: 'principal', organization_id: 'org-1' },
            ]),
        },
        behavior_incidents: {
          findFirst: jest.fn().mockResolvedValue({ student_id: 's1' }),
        },
        students: {
          findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
        },
      };
      const controller = await build(prisma);
      const bypass: CreateDecisionSupportDto = Object.assign(
        new CreateDecisionSupportDto(),
        {
          explanation: 'label',
          source_fields: ['dangerousness_label'],
        },
      );

      await expect(
        controller.propose(INCIDENT_ID, bypass, requestFor('tenant-1', 'u1')),
      ).rejects.toThrow(UnprocessableEntityException);
    });
  });

  describe('POST sanction (the only route that applies a suspension or fine)', () => {
    const baseDto = {
      incident_id: INCIDENT_ID,
      student_id: 's1',
      sanction_type: 'suspension',
      start_date: '2026-11-10',
      approver_user_id: APPROVER_ID,
    };

    async function build(createSanction: jest.Mock) {
      const moduleRef = await Test.createTestingModule({
        controllers: [DisciplinarySanctionsController],
        providers: [
          { provide: DisciplinaryService, useValue: { createSanction } },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      return moduleRef.get(DisciplinarySanctionsController);
    }

    it('refuses a sanction without a named human approval reference', async () => {
      const createSanction = jest.fn();
      const controller = await build(createSanction);

      expect(() =>
        controller.createSanction(
          Object.assign({}, baseDto, { approval_reference: '   ' }),
          requestFor('tenant-1', 'user-1'),
        ),
      ).toThrow(UnprocessableEntityException);
      expect(createSanction).not.toHaveBeenCalled();
    });

    it('US-60.5 the approver of a sanction must differ from the executor (422, no write)', async () => {
      const createSanction = jest.fn();
      const controller = await build(createSanction);

      expect(() =>
        controller.createSanction(
          Object.assign({}, baseDto, {
            approval_reference: 'approval-7',
            approver_user_id: 'user-1',
          }),
          requestFor('tenant-1', 'user-1'),
        ),
      ).toThrow(UnprocessableEntityException);
      expect(createSanction).not.toHaveBeenCalled();
    });

    it('FR-016 stores the sanction approval reference with the sanction it authorises', async () => {
      const createSanction = jest.fn().mockReturnValue({ id: 'sanc-1' });
      const controller = await build(createSanction);

      controller.createSanction(
        Object.assign({}, baseDto, { approval_reference: 'approval-7' }),
        requestFor('tenant-1', 'user-1'),
      );
      expect(createSanction).toHaveBeenCalledTimes(1);
      // FR-020: the service receives the server-derived actor (tenant +
      // executor), the sanction fields and the named approval separately; the
      // service writes approval_reference / approved_by / imposed_by from them
      // (row composition: disciplinary-hearings.service.spec).
      const [actor, sanction, approval] = createSanction.mock.calls[0];
      expect(actor).toEqual({ tenantId: 'tenant-1', actorId: 'user-1' });
      // Validated and passed on, not discarded.
      expect(approval).toEqual({
        approvalReference: 'approval-7',
        approverId: APPROVER_ID,
      });
      // The body cannot smuggle the approval or tenant into the row itself.
      expect(sanction).not.toHaveProperty('approval_reference');
      expect(sanction).not.toHaveProperty('approver_user_id');
      expect(sanction).not.toHaveProperty('tenant_id');
    });
  });
});
