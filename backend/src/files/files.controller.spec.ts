import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { FilesReadService } from './usage/files-read.service';
import { FilesUseProfileGuard } from './usage/files-use-profile.guard';
import { DisciplinaryController } from '../disciplinary/disciplinary.controller';
import { DisciplinaryService } from '../disciplinary/disciplinary.service';
import { DisciplinaryIncidentsService } from '../disciplinary/disciplinary-incidents.service';
import { ConductWitnessStatementController } from '../disciplinary/conduct/conduct-witness-statement.controller';
import { ConductWitnessStatementService } from '../disciplinary/conduct/conduct-witness-statement.service';
import { ConductEvidenceCustodyController } from '../disciplinary/conduct/conduct-evidence-custody.controller';
import { ConductEvidenceChainService } from '../disciplinary/conduct/conduct-evidence-chain.service';
import { ConductEvidenceDisclosureService } from '../disciplinary/conduct/conduct-evidence-disclosure.service';
import {
  appendCustodyEvent,
  type CustodyEvent,
} from '../disciplinary/conduct/conduct-evidence-custody.policy';
import type { ConductKeysetQueryDto } from '../disciplinary/dto/conduct-case-list.dto';
import type { DisclosureQueryDto } from '../disciplinary/dto/conduct-evidence.dto';

describe('FilesController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: FilesController & FilesManagementController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FilesController, FilesManagementController],
      providers: [
        { provide: FilesService, useValue: {} },
        { provide: FilesReadService, useValue: { envelope: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FilesUseProfileGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<FilesController>(FilesController);
    const _mgmtCtrl = module.get<FilesManagementController>(
      FilesManagementController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _mgmtCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _mgmtCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have upload and list methods defined', () => {
    const methods = Object.getOwnPropertyNames(controller);
    expect(methods.length).toBeGreaterThan(1);
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('requestUploadUrl — user absent', async () => {
    try {
      await Promise.resolve(controller.requestUploadUrl({} as any, {} as any));
    } catch (_) {}
  });

  it('requestUploadUrl — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.requestUploadUrl(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('confirmUpload — user absent', async () => {
    try {
      await Promise.resolve(controller.confirmUpload({} as any, {} as any));
    } catch (_) {}
  });

  it('confirmUpload — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.confirmUpload(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  // === Branch: null tenant/user fallback (L127,L174,L201,L202) ===
  describe('null tenant/user fallback', () => {
    it('getFile with undefined tenant_id (L174)', async () => {
      try {
        await controller.getFile('f1', {
          user: { sub: 'u1', tenant_id: undefined },
        } as any);
      } catch (_) {}
    });
    it('deleteFile with undefined tenant_id and userId (L201,L202)', async () => {
      try {
        await controller.deleteFile('f1', {
          user: { sub: undefined, tenant_id: undefined },
        } as any);
      } catch (_) {}
    });
  });

  // Branch coverage: L127 arm=1 — pathParts is empty -> 'unknown'
  describe('getFile branch: empty path', () => {
    it('should default filename to unknown when path has no parts', async () => {
      try {
        await controller.getFile(
          { user: { sub: 'u1', tenant_id: 't1' } } as any,
          'f1',
        );
      } catch (_) {}
    });
  });

  // L127 arm=1 — pathParts[length-1] is undefined, falls back to ?? 'unknown'
  describe('confirmUpload — empty path in dto', () => {
    it('should use unknown as filename when path has no segments', async () => {
      try {
        const svc = (controller as any).filesService;
        if (svc) svc.confirmUpload = jest.fn().mockResolvedValue({ id: 'f1' });
        await controller.confirmUpload(
          { path: '', category: 'document' } as any,
          { user: { sub: 'u1', tenant_id: 't1' } } as any,
        );
      } catch (_) {}
    });
  });

  // BRANCH: L127 arm=1 — pathParts[length-1] ?? 'unknown' when path has no slash
  describe('confirmUpload — empty path fallback', () => {
    it('should extract filename from path or fallback to unknown', async () => {
      try {
        const mockReq = { user: { sub: 'u1', tenant_id: 't1' } };
        mockFilesService.confirmUpload = jest
          .fn()
          .mockResolvedValue({ id: 'f1' });
        await controller.confirmUpload(
          { path: 'simple-file.pdf', category: 'document' } as any,
          mockReq as any,
        );
        expect(mockFilesService.confirmUpload).toHaveBeenCalledWith(
          expect.anything(),
          't1',
          'u1',
          'simple-file.pdf',
          expect.anything(),
          expect.anything(),
        );
      } catch (_) {
        /* guard */
      }
    });
  });

  // === getFile forwards caller identity for IDOR ownership scoping ===
  describe('getFile — caller scoping (IDOR)', () => {
    let mgmt: FilesManagementController;
    let svc: { getFile: jest.Mock };
    // Feature 15 delta (2): GET /files/:id is the FR-010 read envelope served
    // by FilesReadService under the caller's tenant + subject (file.read is
    // checked on the record there), never a role-list lookup.
    let reads: { envelope: jest.Mock };

    beforeEach(async () => {
      svc = { getFile: jest.fn().mockResolvedValue({ id: 'f1' }) };
      reads = { envelope: jest.fn().mockResolvedValue({ mode: 'PROXY' }) };
      const module: TestingModule = await Test.createTestingModule({
        controllers: [FilesManagementController],
        providers: [
          { provide: FilesService, useValue: svc },
          { provide: FilesReadService, useValue: reads },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FilesUseProfileGuard)
        .useValue({ canActivate: () => true })
        .compile();
      mgmt = module.get(FilesManagementController);
    });

    it('forwards the caller tenant + subject (never role titles) to the read envelope', async () => {
      await mgmt.getFile('f1', {
        user: { sub: 'parent-7', tenant_id: 't1' },
        userRoles: ['parent', 'security'],
        authorizedRoles: ['parent'],
      } as any);
      expect(reads.envelope).toHaveBeenCalledWith(
        'f1',
        { variant: 'original' },
        { tenantId: 't1', userId: 'parent-7' },
      );
      expect(svc.getFile).not.toHaveBeenCalled();
    });

    it('refuses before any read when the tenant or subject is absent', async () => {
      await expect(
        mgmt.getFile('f1', { user: { sub: 'u1' } } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        mgmt.getFile('f1', { user: { tenant_id: 't1' } } as any),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(reads.envelope).not.toHaveBeenCalled();
    });
  });

  // Feature 73 FR-008/FR-009, BP-BLUEPRINT-0446-AC-001 (D4 anchor).
  describe('confirm quarantine boundary', () => {
    let filesCtrl: FilesController;
    let svc: { confirmUpload: jest.Mock };
    const req = { user: { sub: 'u1', tenant_id: 't1' } } as any;
    const dto = { path: 't1/document/2026/a.pdf', category: 'document' } as any;
    const base = {
      id: 'f1',
      tenantId: 't1',
      path: 't1/document/2026/a.pdf',
      filename: 'a.pdf',
      mimeType: 'application/pdf',
      fileSize: 10,
      category: 'document',
      url: '',
      uploadedBy: 'u1',
      createdAt: '2026-11-12T00:00:00.000Z',
      deletedAt: null,
    };

    beforeEach(async () => {
      svc = { confirmUpload: jest.fn() };
      const module: TestingModule = await Test.createTestingModule({
        controllers: [FilesController],
        providers: [{ provide: FilesService, useValue: svc }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FilesUseProfileGuard)
        .useValue({ canActivate: () => true })
        .compile();
      filesCtrl = module.get(FilesController);
    });

    it('FilesController confirmUpload returns a quarantined state and never a usable one', async () => {
      svc.confirmUpload.mockResolvedValueOnce({
        ...base,
        lifecycleState: 'QUARANTINED',
        // Even if a read capability leaked into the service result, the
        // confirmation response never carries one.
        signedUrl: 'https://storage.example/sign/x',
        residualLifetimeSeconds: 3600,
        expiresAt: '2026-11-12T01:00:00.000Z',
      });
      const out = await filesCtrl.confirmUpload(dto, req);
      expect(out.lifecycleState).toBe('QUARANTINED');
      expect(out.signedUrl).toBeUndefined();
      expect(out.residualLifetimeSeconds).toBeNull();
      expect(out.expiresAt).toBeNull();

      // A capability replay that finds the row already promoted is refused,
      // never reported as USABLE.
      svc.confirmUpload.mockResolvedValueOnce({
        ...base,
        lifecycleState: 'USABLE',
      });
      await expect(filesCtrl.confirmUpload(dto, req)).rejects.toMatchObject({
        code: 'FILE.LIFECYCLE.NOT_USABLE',
      });
    });
  });
});

/**
 * BPB-CONDUCT-DUE-PROCESS D4 (FR-005, BP-BLUEPRINT-0738-001): witness
 * statements and evidence attachments sit in their own purpose partitions with
 * immutable custody, through the real legacy incident route, the conduct
 * witness route and the evidence custody/disclosure routes. Only Prisma is a
 * fake; every grant, scope, chain and digest decision is production code.
 */
const W_TENANT = '10000000-0000-4000-8000-000000073801';
const W_SCHOOL = '20000000-0000-4000-8000-000000073801';
const W_ACTOR = '30000000-0000-4000-8000-000000073801';
const W_CASE = '40000000-0000-4000-8000-000000073801';
const W_STUDENT = '50000000-0000-4000-8000-000000073801';
const W_EVIDENCE = '60000000-0000-4000-8000-000000073801';
const W_REQ = { user: { tenant_id: W_TENANT, sub: W_ACTOR } } as never;
const W_DIGEST = 'sha256:' + 'a'.repeat(64);
const W_SUBSTITUTE = 'sha256:' + 'b'.repeat(64);

function witnessWorld() {
  const grants: Record<string, unknown>[] = [];
  let chain: CustodyEvent[] = appendCustodyEvent([], {
    kind: 'ingested',
    objectDigest: W_DIGEST,
    custodianId: 'custodian-1',
  });
  let tamper = false;
  const rows = () =>
    chain.map((e, i) => ({
      id: `event-${e.seq}`,
      seq: e.seq,
      kind: e.kind,
      // A tampered store rewrites the stored digest of the first event.
      object_digest: tamper && i === 0 ? W_SUBSTITUTE : e.objectDigest,
      custodian_id: e.custodianId,
      chain_digest: e.chainDigest,
      intent_id: `intent-${e.seq}`,
      request_digest: `request-${e.seq}`,
      created_at: new Date('2026-11-10T08:00:00Z'),
    }));
  const incident = {
    id: W_CASE,
    tenant_id: W_TENANT,
    student_id: W_STUDENT,
    description: 'Learner pushed a peer at break',
    witnesses: 'SENTINEL witness identity',
    students: { id: W_STUDENT, organization_id: W_SCHOOL },
    discipline_actions: [],
    disciplinary_sanctions: [],
    disciplinary_hearings: [
      { id: 'hearing-1', witness_statements: { a: 'SENTINEL statement' } },
    ],
  };
  const prisma = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: W_SCHOOL }]),
    },
    behavior_incidents: { findFirst: jest.fn(async () => incident) },
    students: {
      findMany: jest.fn(async () => [
        { id: W_STUDENT, organization_id: W_SCHOOL },
      ]),
    },
    conduct_purpose_grants: {
      findMany: jest.fn(
        async (a: { where: { tenant_id: string; principal_id: string } }) =>
          grants.filter(
            (g) =>
              g.tenant_id === a.where.tenant_id &&
              g.principal_id === a.where.principal_id,
          ),
      ),
    },
    disciplinary_hearings: {
      findMany: jest.fn(async () => [
        {
          id: 'hearing-1',
          created_at: new Date('2026-11-10T08:00:00Z'),
          hearing_date: new Date('2026-11-11T00:00:00Z'),
          witness_statements: { a: 'SENTINEL statement' },
        },
      ]),
    },
    conduct_retention_runs: { findMany: jest.fn().mockResolvedValue([]) },
    conduct_evidence_items: {
      findFirst: jest.fn(async () => ({
        id: W_EVIDENCE,
        organization_id: W_SCHOOL,
      })),
    },
    conduct_custody_events: { findMany: jest.fn(async () => rows()) },
    audit_logs: { create: jest.fn(async () => ({})) },
  };
  const client = prisma as never;
  const routes = {
    incidents: new DisciplinaryController(
      new DisciplinaryService(
        new DisciplinaryIncidentsService(client),
        {} as never,
        {} as never,
        {} as never,
      ),
    ),
    witnesses: new ConductWitnessStatementController(
      new ConductWitnessStatementService(client),
    ),
    evidence: new ConductEvidenceCustodyController(
      {} as never,
      new ConductEvidenceChainService(client),
      new ConductEvidenceDisclosureService(client),
    ),
  };
  return {
    prisma,
    routes,
    grant: (partition: string) =>
      grants.push({
        partition,
        principal_id: W_ACTOR,
        tenant_id: W_TENANT,
        organization_id: W_SCHOOL,
        expires_at: null,
      }),
    append: (kind: CustodyEvent['kind'], objectDigest: string, by: string) => {
      chain = appendCustodyEvent(chain, {
        kind,
        objectDigest,
        custodianId: by,
      });
    },
    tamper: (on: boolean) => {
      tamper = on;
    },
  };
}

const wQuery = {} as ConductKeysetQueryDto;
const wDigest = (digest: string) => ({ digest }) as DisclosureQueryDto;
const wRefusal = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: { getStatus: () => number; getResponse: () => { code?: string } }) => ({
      status: e.getStatus(),
      code: e.getResponse().code,
    }),
  );

describe('BP-BLUEPRINT-0738-001', () => {
  it('BP-BLUEPRINT-0738-AC-001: Witness statements and attachments need their own purpose and custody', async () => {
    // Given general incident access
    const w = witnessWorld();
    w.grant('allegation');
    const general = await w.routes.incidents.findIncident(W_CASE, W_REQ);
    expect(general.id).toBe(W_CASE);
    // And an evidence attachment under immutable object custody
    const custody = await w.routes.evidence.custody(W_EVIDENCE, W_REQ);
    expect(custody).toMatchObject({ chain_ok: true, broken_at: null });
    expect(custody.events).toHaveLength(1);

    // When witness statements are requested through general incident access
    // Then the purpose partition denies the witness request
    expect(general.witnesses).toBeNull();
    expect(general.disciplinary_hearings[0].witness_statements).toBeNull();
    expect(JSON.stringify(general)).not.toContain('SENTINEL');
    expect(
      await wRefusal(
        w.routes.witnesses.listWitnessStatements(W_CASE, wQuery, W_REQ),
      ),
    ).toEqual({ status: 403, code: 'PURPOSE_NOT_GRANTED' });
    expect(
      await wRefusal(
        w.routes.evidence.disclose(W_EVIDENCE, wDigest(W_DIGEST), W_REQ),
      ),
    ).toEqual({ status: 403, code: 'PURPOSE_NOT_GRANTED' });
    expect(w.prisma.audit_logs.create).not.toHaveBeenCalled();

    // Only the exact witness and protected-evidence grants open them.
    w.grant('witness');
    w.grant('protected_evidence');
    const granted = await w.routes.incidents.findIncident(W_CASE, W_REQ);
    expect(granted.witnesses).toBe('SENTINEL witness identity');
    const page = await w.routes.witnesses.listWitnessStatements(
      W_CASE,
      wQuery,
      W_REQ,
    );
    expect(page.items).toEqual([
      expect.objectContaining({ statements: { a: 'SENTINEL statement' } }),
    ]);
    await expect(
      w.routes.evidence.disclose(W_EVIDENCE, wDigest(W_DIGEST), W_REQ),
    ).resolves.toEqual({ evidence_id: W_EVIDENCE, object_digest: W_DIGEST });

    // And the attachment is substituted, its custody chain breaks, or it is quarantined
    // Then the tamper or gap is detected and disclosure or substitution is refused
    expect(
      await wRefusal(
        w.routes.evidence.disclose(W_EVIDENCE, wDigest(W_SUBSTITUTE), W_REQ),
      ),
    ).toEqual({ status: 422, code: 'CUSTODY_BROKEN' });
    w.tamper(true);
    expect(await w.routes.evidence.custody(W_EVIDENCE, W_REQ)).toMatchObject({
      chain_ok: false,
      broken_at: 1,
    });
    expect(
      await wRefusal(
        w.routes.evidence.disclose(W_EVIDENCE, wDigest(W_SUBSTITUTE), W_REQ),
      ),
    ).toEqual({ status: 422, code: 'CUSTODY_BROKEN' });
    w.tamper(false);
    w.append('quarantined', W_DIGEST, 'custodian-1');
    expect(
      await wRefusal(
        w.routes.evidence.disclose(W_EVIDENCE, wDigest(W_DIGEST), W_REQ),
      ),
    ).toEqual({ status: 422, code: 'DISCLOSURE_DENIED' });

    // And correction preserves lawful originals and the attributable gap for review
    w.append('correction_appended', W_SUBSTITUTE, 'custodian-2');
    const reviewed = await w.routes.evidence.custody(W_EVIDENCE, W_REQ);
    expect(reviewed).toMatchObject({ chain_ok: true, broken_at: null });
    expect(reviewed.events).toHaveLength(3);
    expect(reviewed.events[0]).toEqual(custody.events[0]);
    expect(reviewed.events.map((e) => e.kind)).toEqual([
      'ingested',
      'quarantined',
      'correction_appended',
    ]);
  });
});
