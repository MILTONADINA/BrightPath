import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { FilesReadService } from './usage/files-read.service';
import { FilesUseProfileGuard } from './usage/files-use-profile.guard';
import type { Request } from 'express';
import { ConfirmUploadDto, FileCategory, RequestUploadUrlDto } from './dto';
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

  it('should have upload and list methods defined', () => {
    const methods = Object.getOwnPropertyNames(controller);
    expect(methods.length).toBeGreaterThan(1);
  });

  // ========== TENANT AND ACTOR FAIL CLOSED ==========
  // Upload, confirm and delete resolve the tenant (403) and then the acting
  // subject (401) before FilesService (service_role Prisma + storage). The
  // legacy getFile absent-tenant/subject case is proven below in
  // 'refuses before any read when the tenant or subject is absent'.
  describe('tenant and actor fail closed', () => {
    let filesCtrl: FilesController;
    let mgmtCtrl: FilesManagementController;
    let svc: {
      requestUploadUrl: jest.Mock;
      confirmUpload: jest.Mock;
      deleteFile: jest.Mock;
    };
    const fileId = '00000000-0000-4000-8000-000000000001';
    const uploadDto: RequestUploadUrlDto = {
      filename: 'a.pdf',
      mimeType: 'application/pdf',
      fileSize: 10,
      category: FileCategory.DOCUMENT,
    };
    const confirmDto: ConfirmUploadDto = {
      intentId: '00000000-0000-4000-8000-000000000002',
      category: FileCategory.DOCUMENT,
    };

    beforeEach(async () => {
      svc = {
        requestUploadUrl: jest.fn(),
        confirmUpload: jest.fn(),
        deleteFile: jest.fn(),
      };
      const module: TestingModule = await Test.createTestingModule({
        controllers: [FilesController, FilesManagementController],
        providers: [
          { provide: FilesService, useValue: svc },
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
      filesCtrl = module.get(FilesController);
      mgmtCtrl = module.get(FilesManagementController);
    });

    const routes: Array<[string, (r: Request) => Promise<unknown>]> = [
      ['requestUploadUrl', (r) => filesCtrl.requestUploadUrl(uploadDto, r)],
      ['confirmUpload', (r) => filesCtrl.confirmUpload(confirmDto, r)],
      ['deleteFile', (r) => mgmtCtrl.deleteFile(fileId, r)],
    ];
    const noServiceCall = () => {
      expect(svc.requestUploadUrl).not.toHaveBeenCalled();
      expect(svc.confirmUpload).not.toHaveBeenCalled();
      expect(svc.deleteFile).not.toHaveBeenCalled();
    };

    it.each(routes)(
      '%s — user absent is 403 Tenant context required',
      async (_r, call) => {
        await expect(call({} as Partial<Request> as Request)).rejects.toThrow(
          new ForbiddenException('Tenant context required'),
        );
        noServiceCall();
      },
    );

    it.each(routes)(
      '%s — falsy tenant/sub is 403 Tenant context required',
      async (_r, call) => {
        await expect(
          call({ user: { sub: '', userId: '', tenant_id: '' } } as Request),
        ).rejects.toThrow(new ForbiddenException('Tenant context required'));
        noServiceCall();
      },
    );

    it.each(routes)(
      '%s — tenant present but no subject is 401 Authenticated actor required',
      async (_r, call) => {
        await expect(
          call({ user: { sub: '', userId: '', tenant_id: 't1' } } as Request),
        ).rejects.toThrow(
          new UnauthorizedException('Authenticated actor required'),
        );
        noServiceCall();
      },
    );

    it('deleteFile forwards the caller tenant and subject', async () => {
      await mgmtCtrl.deleteFile(fileId, {
        user: { sub: 'u1', userId: 'u1', tenant_id: 't1' },
      } as Request);
      expect(svc.deleteFile).toHaveBeenCalledWith(fileId, 't1', 'u1');
    });

    it('confirmUpload without client metadata forwards unknown / octet-stream / 0', async () => {
      svc.confirmUpload.mockResolvedValue({
        id: 'f1',
        lifecycleState: 'QUARANTINED',
      });
      await filesCtrl.confirmUpload(confirmDto, {
        user: { sub: 'u1', userId: 'u1', tenant_id: 't1' },
      } as Request);
      expect(svc.confirmUpload).toHaveBeenCalledWith(
        confirmDto,
        't1',
        'u1',
        'unknown',
        'application/octet-stream',
        0,
      );
    });

    it('confirmUpload forwards the client file name, type and size when sent', async () => {
      svc.confirmUpload.mockResolvedValue({
        id: 'f1',
        lifecycleState: 'QUARANTINED',
      });
      const named: ConfirmUploadDto = {
        ...confirmDto,
        fileName: 'simple-file.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 42,
      };
      await filesCtrl.confirmUpload(named, {
        user: { sub: 'u1', userId: 'u1', tenant_id: 't1' },
      } as Request);
      expect(svc.confirmUpload).toHaveBeenCalledWith(
        named,
        't1',
        'u1',
        'simple-file.pdf',
        'application/pdf',
        42,
      );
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
