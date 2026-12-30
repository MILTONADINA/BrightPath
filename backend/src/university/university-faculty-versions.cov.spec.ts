import { NotFoundException } from '@nestjs/common';
import { UniversityFacultyVersionsService } from './university-faculty-versions.service';
import * as scopeHelper from './university-structure-scope.helper';

jest.mock('./university-tertiary-ports', () => ({
  TERTIARY_CAPABILITY_GRANTS: Symbol('g'),
  requireTertiaryCapability: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./university-structure-scope.helper', () => ({
  scopedFacultyLeaf: jest.fn(),
  facultyVersionView: jest.fn((row: { id: string; version_no?: number }) => ({
    id: row.id,
    v: row.version_no,
  })),
  versionCursor: jest.fn(),
}));
jest.mock('./university-structure-versions.helper', () => ({
  auditTertiary: jest.fn(),
  boundedTertiaryLimit: jest.fn((l?: number) => l ?? 20),
  isUniqueViolation: (e: { code?: string }) => e?.code === 'P2002',
  lockVersionChain: jest.fn(),
  tertiaryIntentConflict: () => new Error('intent-conflict'),
  tertiaryIntentDigest: jest.fn(() => 'digest'),
  versionConflict: (m: string) => new Error(`version-conflict: ${m}`),
  versionPage: jest.fn((items: unknown[], limit: number) => ({
    items: items.slice(0, limit),
    more: items.length > limit,
  })),
}));

const scope = { tenantId: 't', organizationId: 'o', actorId: 'a' };
const ctx = {} as never;
const dto = {
  intent_id: 'i',
  faculty_name: ' N ',
  faculty_code: ' ab ',
  base_version_id: null,
} as never;

function mk() {
  const fv = {
    findFirst: jest.fn(),
    create: jest.fn(),
    updateMany: jest.fn(),
    findFirstOrThrow: jest.fn(),
    findMany: jest.fn(),
  };
  const prisma: Record<string, any> = { faculty_versions: fv };
  prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
  (scopeHelper.scopedFacultyLeaf as jest.Mock).mockResolvedValue(scope);
  return {
    fv,
    svc: new UniversityFacultyVersionsService(prisma as never, {} as never),
  };
}

describe('createDraft race', () => {
  it('after a unique violation returns the raced draft with the same digest', async () => {
    const { fv, svc } = mk();
    fv.findFirst
      .mockResolvedValueOnce(null) // replay
      .mockResolvedValueOnce(null) // head
      .mockResolvedValueOnce({ id: 'raced', intent_digest: 'digest' }); // raced replay
    fv.create.mockRejectedValue(
      Object.assign(new Error('dup'), { code: 'P2002' }),
    );
    expect(await svc.createDraft(ctx, 'f1', dto)).toEqual({
      id: 'raced',
      v: undefined,
    });
    expect(fv.findFirst.mock.calls[2][0].where).toEqual({
      tenant_id: 't',
      organization_id: 'o',
      intent_id: 'i',
    });
  });

  it('after a unique violation with no raced draft reports a superseded base', async () => {
    const { fv, svc } = mk();
    fv.findFirst.mockResolvedValue(null);
    fv.create.mockRejectedValue(
      Object.assign(new Error('dup'), { code: 'P2002' }),
    );
    await expect(svc.createDraft(ctx, 'f1', dto)).rejects.toThrow(
      'concurrent change superseded',
    );
  });
});

describe('publish', () => {
  const pdto = { intent_id: 'i' } as never;
  it('404s for a version outside the faculty, tenant or school', async () => {
    const { fv, svc } = mk();
    fv.findFirst.mockResolvedValue(null);
    await expect(svc.publish(ctx, 'f1', 'v1', pdto)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(fv.findFirst.mock.calls[0][0].where).toEqual({
      id: 'v1',
      tenant_id: 't',
      organization_id: 'o',
      stable_id: 'f1',
    });
  });

  it('is idempotent for an already published version', async () => {
    const { fv, svc } = mk();
    fv.findFirst.mockResolvedValue({
      id: 'v1',
      publication_state: 'published',
      version_no: 2,
    });
    expect(await svc.publish(ctx, 'f1', 'v1', pdto)).toEqual({
      id: 'v1',
      v: 2,
    });
    expect(fv.updateMany).not.toHaveBeenCalled();
  });

  it('reports a concurrent change when the draft cannot be moved', async () => {
    const { fv, svc } = mk();
    fv.findFirst
      .mockResolvedValueOnce({ id: 'v1', publication_state: 'draft' })
      .mockResolvedValueOnce({ id: 'v1' });
    fv.updateMany.mockResolvedValue({ count: 0 });
    await expect(svc.publish(ctx, 'f1', 'v1', pdto)).rejects.toThrow(
      'changed concurrently',
    );
    expect(fv.updateMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't',
      organization_id: 'o',
      publication_state: 'draft',
    });
  });
});
