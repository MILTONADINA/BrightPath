import { Prisma } from '@prisma/client';
import { OrganizationInstitutionsTaxonomyService } from './organization-institutions-taxonomy.service';
import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';

jest.mock('./organization-activation-applicability.helper', () => ({
  ...jest.requireActual('./organization-activation-applicability.helper'),
  assertInstitutionOperationAdmitted: jest.fn(),
  evaluateInstitutionOperation: jest.fn(),
}));
jest.mock('./organization-institutions-scope.helper', () => ({
  ...jest.requireActual('./organization-institutions-scope.helper'),
  authorizeSetup: jest.fn().mockResolvedValue(undefined),
  loadLeaf: jest.fn().mockResolvedValue(undefined),
  auditSetup: jest.fn().mockResolvedValue(undefined),
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const scope = require('./organization-institutions-scope.helper');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const gate = require('./organization-activation-applicability.helper');

const T = 'tenant-1';
const ORG = 'org-1';
const actor = { tenantId: T, userId: 'u1' } as never;
const dto = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'intent-1',
    base_version_no: null,
    institution_type: 'primary_school',
    local_label: 'Local',
    ...over,
  }) as never;
const row = (over: Record<string, unknown> = {}) => ({
  id: 'x1',
  organization_id: ORG,
  version_no: 1,
  institution_type: 'primary_school',
  local_label: 'Local',
  created_at: new Date(),
  ...over,
});
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

function setup() {
  const tx = { institution_taxonomy_versions: { create: jest.fn() } };
  const prisma = {
    institution_taxonomy_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  return {
    prisma,
    tx,
    svc: new OrganizationInstitutionsTaxonomyService(
      prisma as never,
      {} as never,
      {} as never,
    ),
  };
}

beforeEach(() => jest.clearAllMocks());

describe('OrganizationInstitutionsTaxonomyService.append', () => {
  it('appends the next version in tenant and leaf scope with audit; classification enables nothing', async () => {
    const { prisma, tx, svc } = setup();
    prisma.institution_taxonomy_versions.findFirst.mockResolvedValue(null);
    tx.institution_taxonomy_versions.create.mockResolvedValue(row());
    const out = await svc.append(actor, ORG, dto(), 'idem');
    expect(out).toMatchObject({ id: 'x1', enabled_operations: [] });
    expect(gate.assertInstitutionOperationAdmitted).toHaveBeenCalledWith(
      expect.objectContaining({
        operation: CAP.TAXONOMY_APPEND,
        institutionType: 'primary_school',
      }),
      expect.anything(),
      ORG,
    );
    expect(
      tx.institution_taxonomy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      version_no: 1,
      intent_id: 'intent-1',
      idempotency_key: 'idem',
      created_by: 'u1',
    });
    expect(scope.auditSetup).toHaveBeenCalledWith(
      tx,
      expect.anything(),
      'taxonomy.version.appended',
      'institution_taxonomy_version',
      'x1',
      { version_no: 1, institution_type: 'primary_school' },
    );
  });

  it('stores a missing local label as null', async () => {
    const { prisma, tx, svc } = setup();
    prisma.institution_taxonomy_versions.findFirst.mockResolvedValue(null);
    tx.institution_taxonomy_versions.create.mockResolvedValue(
      row({ local_label: null }),
    );
    await svc.append(actor, ORG, dto({ local_label: undefined }), 'idem');
    expect(
      tx.institution_taxonomy_versions.create.mock.calls[0][0].data.local_label,
    ).toBeNull();
  });

  it('replays a prior intent with the same digest, conflicts with a different one', async () => {
    const { prisma, tx, svc } = setup();
    let digest = '';
    prisma.institution_taxonomy_versions.findFirst.mockResolvedValueOnce(null);
    tx.institution_taxonomy_versions.create.mockImplementation(
      async (a: { data: { intent_digest: string } }) => {
        digest = a.data.intent_digest;
        return row();
      },
    );
    await svc.append(actor, ORG, dto(), 'k');
    prisma.institution_taxonomy_versions.findFirst.mockResolvedValueOnce(
      row({ intent_digest: digest }),
    );
    await expect(svc.append(actor, ORG, dto(), 'k')).resolves.toMatchObject({
      id: 'x1',
      enabled_operations: [],
    });
    prisma.institution_taxonomy_versions.findFirst.mockResolvedValueOnce(
      row({ intent_digest: 'other' }),
    );
    await expect(svc.append(actor, ORG, dto(), 'k')).rejects.toMatchObject({
      code: 'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('refuses a stale base version', async () => {
    const { prisma, svc } = setup();
    prisma.institution_taxonomy_versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row({ version_no: 2 }));
    await expect(
      svc.append(actor, ORG, dto({ base_version_no: 1 }), 'k'),
    ).rejects.toMatchObject({
      code: 'INSTITUTION.VERSION.CONFLICT',
      details: { current_version_no: 2 },
    });
  });

  describe('unique violation race', () => {
    it('rethrows other errors', async () => {
      const { prisma, tx, svc } = setup();
      prisma.institution_taxonomy_versions.findFirst.mockResolvedValue(null);
      tx.institution_taxonomy_versions.create.mockRejectedValue(
        new Error('boom'),
      );
      await expect(svc.append(actor, ORG, dto(), 'k')).rejects.toThrow('boom');
    });
    it('returns the raced row for the same digest', async () => {
      const { prisma, tx, svc } = setup();
      let digest = '';
      prisma.institution_taxonomy_versions.findFirst.mockImplementation(
        async (a: { where: { intent_id?: string } }) =>
          a.where.intent_id && digest
            ? row({ id: 'raced', intent_digest: digest })
            : null,
      );
      tx.institution_taxonomy_versions.create.mockImplementation(
        async (a: { data: { intent_digest: string } }) => {
          digest = a.data.intent_digest;
          throw unique();
        },
      );
      await expect(svc.append(actor, ORG, dto(), 'k')).resolves.toMatchObject({
        id: 'raced',
        enabled_operations: [],
      });
    });
    it('conflicts for a raced row with another digest', async () => {
      const { prisma, tx, svc } = setup();
      prisma.institution_taxonomy_versions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(row({ intent_digest: 'x' }));
      tx.institution_taxonomy_versions.create.mockRejectedValue(unique());
      await expect(svc.append(actor, ORG, dto(), 'k')).rejects.toMatchObject({
        code: 'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
      });
    });
    it('reports the current version when another intent won', async () => {
      const { prisma, tx, svc } = setup();
      prisma.institution_taxonomy_versions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(row({ version_no: 4 }));
      tx.institution_taxonomy_versions.create.mockRejectedValue(unique());
      await expect(svc.append(actor, ORG, dto(), 'k')).rejects.toMatchObject({
        code: 'INSTITUTION.VERSION.CONFLICT',
        details: { current_version_no: 4 },
      });
    });
    it('reports null when no version exists after the race', async () => {
      const { prisma, tx, svc } = setup();
      prisma.institution_taxonomy_versions.findFirst.mockResolvedValue(null);
      tx.institution_taxonomy_versions.create.mockRejectedValue(unique());
      await expect(svc.append(actor, ORG, dto(), 'k')).rejects.toMatchObject({
        details: { current_version_no: null },
      });
    });
  });
});

describe('OrganizationInstitutionsTaxonomyService.list', () => {
  it('pages newest first within tenant and leaf', async () => {
    const { prisma, svc } = setup();
    prisma.institution_taxonomy_versions.findMany.mockResolvedValue([
      row({ version_no: 3 }),
      row({ version_no: 2 }),
    ]);
    const out = await svc.list(actor, ORG, {
      limit: 1,
      before_version_no: 5,
    } as never);
    expect(out.items).toHaveLength(1);
    expect(out.next_before_version_no).toBe(3);
    expect(
      prisma.institution_taxonomy_versions.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: { tenant_id: T, organization_id: ORG, version_no: { lt: 5 } },
      take: 2,
    });
  });
  it('lists without a cursor using the default page', async () => {
    const { prisma, svc } = setup();
    prisma.institution_taxonomy_versions.findMany.mockResolvedValue([]);
    await svc.list(actor, ORG, {} as never);
    expect(
      prisma.institution_taxonomy_versions.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, organization_id: ORG });
  });
});

describe('OrganizationInstitutionsTaxonomyService.operationAccess', () => {
  it('evaluates the exact operation under the current classification and maps blockers', async () => {
    const { prisma, svc } = setup();
    prisma.institution_taxonomy_versions.findFirst.mockResolvedValue(
      row({ institution_type: 'university' }),
    );
    gate.evaluateInstitutionOperation.mockReturnValue({
      allowed: false,
      refusal: 'row_not_activatable',
      applicability: {
        blockers: [{ cell: 'c1', reason: 'r1', extra: 'dropped' }],
      },
    });
    const out = await svc.operationAccess(actor, ORG, 'some.operation');
    expect(out).toEqual({
      operation: 'some.operation',
      allowed: false,
      refusal: 'row_not_activatable',
      blockers: [{ cell: 'c1', reason: 'r1' }],
    });
    expect(gate.evaluateInstitutionOperation.mock.calls[0][0]).toMatchObject({
      operation: 'some.operation',
      rowId: '',
      institutionType: 'university',
    });
  });
  it('uses a null institution type when none is classified', async () => {
    const { prisma, svc } = setup();
    prisma.institution_taxonomy_versions.findFirst.mockResolvedValue(null);
    gate.evaluateInstitutionOperation.mockReturnValue({
      allowed: true,
      refusal: null,
      applicability: { blockers: [] },
    });
    await expect(svc.operationAccess(actor, ORG, 'op')).resolves.toMatchObject({
      allowed: true,
      blockers: [],
    });
    expect(
      gate.evaluateInstitutionOperation.mock.calls[0][0].institutionType,
    ).toBeNull();
  });
});
