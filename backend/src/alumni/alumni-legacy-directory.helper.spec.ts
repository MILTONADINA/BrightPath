import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { AlumniDmOperationGuard } from './alumni-dm-operation.guard';
import { DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS } from './alumni-dm-operations';
import { AlumniController } from './alumni.controller';
import {
  admitLegacyAlumniListQuery,
  isLegacyDirectoryUse,
  LEGACY_ALUMNI_DIRECTORY_QUERY_KEYS,
} from './alumni-legacy-directory.helper';

/** The release guard's own refusal, used as the reference response. */
function guardRefusal(): DomainException {
  const reflector = { getAllAndOverride: () => 'ALUMNI_DIRECTORY_SEARCH' };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const guard = new AlumniDmOperationGuard(
    reflector as any,
    DEFAULT_ALUMNI_DM_ENABLED_OPERATIONS,
  );
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    guard.canActivate({ getHandler: () => null, getClass: () => null } as any);
  } catch (e) {
    return e as DomainException;
  }
  throw new Error('release guard admitted a disabled directory operation');
}

function refusalOf(fn: () => unknown): DomainException {
  try {
    fn();
  } catch (e) {
    return e as DomainException;
  }
  throw new Error('legacy directory use was admitted');
}

function controllerWith(findAllAlumni: jest.Mock) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return new AlumniController({ findAllAlumni } as any);
}

const REQ = {
  user: { tenant_id: 'tenant-1' },
  organizationScope: { tenantId: 'tenant-1', organizationIds: ['school-1'] },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
} as any;

describe('alumni legacy directory (feature 45 FR-001 FR-002 US-45.1)', () => {
  it('FR-002 US-45.1 a legacy `search` answers exactly the release guard disabled-operation response', () => {
    const reference = guardRefusal();
    const refusal = refusalOf(() =>
      admitLegacyAlumniListQuery({ search: 'Ada' }),
    );
    expect(refusal).toBeInstanceOf(DomainException);
    expect(refusal.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(refusal.code).toBe(reference.code);
    expect(refusal.getStatus()).toBe(reference.getStatus());
    expect(refusal.getStatus()).toBe(
      ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED],
    );
    expect(refusal.getResponse()).toEqual(reference.getResponse());
  });

  it('FR-001 US-45.1 the refusal is identical for every term, so the legacy path is no presence oracle', () => {
    const terms = [
      '',
      '   ',
      'Ada',
      'Ama Mensah',
      'grad@example.com',
      'ADM-0001',
      'nobody-matches-this',
    ];
    const responses = terms.map((search) =>
      JSON.stringify(
        refusalOf(() => admitLegacyAlumniListQuery({ search })).getResponse(),
      ),
    );
    expect(new Set(responses).size).toBe(1);
    expect(responses[0]).not.toContain('Ada');
    expect(responses[0]).not.toContain('grad@example.com');
  });

  it('FR-002 every declared discovery key is refused and detection is presence-based', () => {
    expect(LEGACY_ALUMNI_DIRECTORY_QUERY_KEYS).toContain('search');
    expect(isLegacyDirectoryUse(undefined)).toBe(false);
    expect(isLegacyDirectoryUse({})).toBe(false);
    expect(isLegacyDirectoryUse({ graduationYear: 2020, limit: 10 })).toBe(
      false,
    );
    expect(isLegacyDirectoryUse({ search: undefined })).toBe(false);
    expect(isLegacyDirectoryUse({ search: '' })).toBe(true);
  });

  it('FR-001 record-management listing keeps working and carries no discovery key downstream', () => {
    const admitted = admitLegacyAlumniListQuery({
      graduationYear: 2020,
      limit: 25,
      after: 'c1',
    });
    expect(admitted).toEqual({ graduationYear: 2020, limit: 25, after: 'c1' });
    expect(admitted).not.toHaveProperty('search');
    expect(admitLegacyAlumniListQuery(undefined)).toEqual({});
  });

  it('FR-001 FR-002 US-45.1 GET /alumni refuses `search` before any domain read', async () => {
    const findAllAlumni = jest.fn();
    const controller = controllerWith(findAllAlumni);
    expect(() => controller.findAllAlumni(REQ, { search: 'Ada' })).toThrow(
      DomainException,
    );
    // refused even without a tenant: the refusal precedes every read.
    expect(() =>
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      controller.findAllAlumni({ user: {} } as any, { search: 'x' }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(findAllAlumni).not.toHaveBeenCalled();
  });

  it('FR-001 US-45.1 GET /alumni without a discovery term still lists with tenant and school scope', async () => {
    const findAllAlumni = jest
      .fn()
      .mockResolvedValue({
        data: [],
        meta: { limit: 50, hasMore: false, nextCursor: null },
      });
    const controller = controllerWith(findAllAlumni);
    await expect(
      controller.findAllAlumni(REQ, { graduationYear: 2021 }),
    ).resolves.toMatchObject({ success: true });
    expect(findAllAlumni).toHaveBeenCalledWith(
      'tenant-1',
      { graduationYear: 2021 },
      REQ.organizationScope,
    );
    expect(findAllAlumni.mock.calls[0][1]).not.toHaveProperty('search');
  });
});
