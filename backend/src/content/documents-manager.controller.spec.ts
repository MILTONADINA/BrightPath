import { Test, TestingModule } from '@nestjs/testing';
import { DocumentsManagerController } from './documents-manager.controller';
import { DocumentsManagerService } from './documents-manager.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { deriveSafeName } from './documents-upload-admission.helper';

describe('DocumentsManagerController', () => {
  let controller: DocumentsManagerController;
  const service = {
    list: jest.fn(),
    getById: jest.fn(),
    downloadUrl: jest.fn(),
    accessLogs: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DocumentsManagerController],
      providers: [{ provide: DocumentsManagerService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(DocumentsManagerController);
  });

  afterEach(() => jest.clearAllMocks());

  // R61: the read endpoints forward the caller's normalized roles (attached by
  // RolesGuard) so the service can enforce a document's access_level tier.
  // INV-TENANCY-013: the schools of the route-authorizing rows travel too.
  const organizationScope = { tenantWide: false, organizationIds: ['org-a'] };
  const req = {
    user: { sub: 'u1' },
    userRoles: ['teacher'],
    organizationScope,
  } as unknown as AuthenticatedRequest;

  it('delegates the validated collection query with JWT scope and roles', async () => {
    const query = { page: 2, limit: 10, search: 'policy' };
    service.list.mockResolvedValue({
      items: [],
      pageInfo: { page: 2, limit: 10, total: 0, hasMore: false },
    });
    await controller.list(query, req);
    expect(service.list).toHaveBeenCalledWith(
      'u1',
      ['teacher'],
      query,
      organizationScope,
    );
  });

  it('delegates getById with the JWT subject, id and caller roles', async () => {
    service.getById.mockResolvedValue({ id: 'd1' });
    expect(await controller.getById('d1', req)).toEqual({ id: 'd1' });
    expect(service.getById).toHaveBeenCalledWith(
      'u1',
      'd1',
      ['teacher'],
      organizationScope,
    );
  });

  it('delegates download with the caller roles', async () => {
    service.downloadUrl.mockResolvedValue({ url: 'http://x' });
    expect(await controller.download('d1', req)).toEqual({ url: 'http://x' });
    expect(service.downloadUrl).toHaveBeenCalledWith(
      'u1',
      'd1',
      ['teacher'],
      organizationScope,
    );
  });

  it('delegates accessLogs with the caller roles', async () => {
    service.accessLogs.mockResolvedValue([]);
    expect(await controller.accessLogs('d1', req)).toEqual([]);
    expect(service.accessLogs).toHaveBeenCalledWith(
      'u1',
      'd1',
      ['teacher'],
      organizationScope,
    );
  });

  it('delegates update with the dto + caller roles (R68 confidentiality gate)', async () => {
    service.update.mockResolvedValue({ id: 'd1' });
    const dto = { title: 'New' };
    expect(await controller.update('d1', dto, req)).toEqual({ id: 'd1' });
    expect(service.update).toHaveBeenCalledWith(
      'u1',
      'd1',
      dto,
      ['teacher'],
      organizationScope,
    );
  });

  it('rejects with 401 and never calls the service when no JWT user is present', async () => {
    await expect(async () =>
      controller.getById('d1', {} as AuthenticatedRequest),
    ).rejects.toThrow(UnauthorizedException);
    expect(service.getById).not.toHaveBeenCalled();
  });
  // Feature 79 D4 anchor (BP-BLUEPRINT-0423-AC-001). Wires the REAL service so
  // the provider request itself is asserted. The route accepts no return or
  // redirect target at all (id + JWT only), so there is no off-allowlist input
  // to admit: the only URL returned is the short-lived storage capability.
  it('serves downloads with an encoded filename and a safe Content-Disposition and refuses an off-allowlist redirect', async () => {
    const createSignedUrl = jest.fn().mockResolvedValue({
      data: { signedUrl: 'https://storage.example.test/signed?token=t' },
      error: null,
    });
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      documents: { findFirst: jest.fn() },
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const supabase = {
      getClient: () => ({ storage: { from: () => ({ createSignedUrl }) } }),
    };
    const real = await Test.createTestingModule({
      controllers: [DocumentsManagerController],
      providers: [
        DocumentsManagerService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const live = real.get(DocumentsManagerController);
    const base = {
      id: 'd1',
      tenant_id: 't1',
      title: 'Report',
      file_url:
        'https://x.test/storage/v1/object/public/file-promoted/t1/documents/k.pdf',
      uploaded_by: 'u9',
      access_level: 'public',
    };

    // 1. Hostile client name: quotes, CR/LF, a path and a double extension.
    const hostile = '../"evil";\r\nX-Injected: 1.pdf.exe';
    prisma.documents.findFirst.mockResolvedValueOnce({
      ...base,
      file_name: hostile,
      safe_name: null,
      lifecycle_state: null,
    });
    const served = await live.download('d1', req);
    expect(Object.keys(served)).toEqual(['url']);
    expect(served.url).toBe('https://storage.example.test/signed?token=t');
    const [, ttl, options] = createSignedUrl.mock.calls[0];
    expect(ttl).toBe(3600);
    expect(options.download).toBe(deriveSafeName(hostile));
    expect(options.download).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(options.download).not.toMatch(/[\r\n";]/);
    // Tenant-predicated read; the stored safe name wins when present.
    expect(prisma.documents.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'd1',
      tenant_id: 't1',
      deleted_at: null,
    });
    prisma.documents.findFirst.mockResolvedValueOnce({
      ...base,
      file_name: 'ignored.pdf',
      safe_name: 'Term_2_report.pdf',
      lifecycle_state: 'scanned_usable',
    });
    await live.download('d1', req);
    expect(createSignedUrl.mock.calls[1][2]).toEqual({
      download: 'Term_2_report.pdf',
    });

    // 2. Quarantined / rejected / unknown lifecycle: no URL is ever minted.
    for (const lifecycle_state of [
      'quarantined',
      'rejected',
      'reserved',
      'odd',
    ]) {
      createSignedUrl.mockClear();
      prisma.documents.findFirst.mockResolvedValueOnce({
        ...base,
        file_name: 'a.pdf',
        safe_name: 'a.pdf',
        lifecycle_state,
      });
      const refusal = await live.download('d1', req).catch((e: unknown) => e);
      expect(refusal).toBeInstanceOf(DomainException);
      expect((refusal as DomainException).code).toBe(
        ErrorCode.SECURITY_FILE_NOT_USABLE,
      );
      expect((refusal as DomainException).getStatus()).toBe(409);
      expect(createSignedUrl).not.toHaveBeenCalled();
    }

    // 3. No redirect input: the handler binds only the id and the request,
    // so a `return_to`/`redirect` query can never steer the response.
    expect(live.download.length).toBe(2);
  });
});
