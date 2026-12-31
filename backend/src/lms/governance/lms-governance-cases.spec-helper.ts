import {
  actor,
  NOW,
  fixture,
  destination,
  capability,
  transfer,
} from './lms-governance.spec-helper';
import { LmsGovernanceModule } from './lms-governance.module';
import {
  noGovernanceAdmission,
  noGovernanceSource,
  noGovernanceStorage,
  noNamedLmsApprovers,
  type GovernanceFamily,
} from './lms-governance.contract';
import { record, nonempty } from './lms-governance-validation.helper';

export function lifecycleCases(family: GovernanceFamily) {
  describe(family, () => {
    it('publishes the exact server-resolved immutable source, not caller toggles', async () => {
      const f = fixture(family);
      await expect(f.service.publish(actor, f.command, NOW)).resolves.toBe(
        f.row,
      );
      expect(f.sources.load).toHaveBeenCalledWith(
        actor.tenantId,
        actor.schoolId,
        f.command.sourceRef,
      );
      expect(f.store.append).toHaveBeenCalledWith(
        actor,
        f.command,
        expect.objectContaining({
          tenant_id: actor.tenantId,
          organization_id: actor.schoolId,
          values: f.source.values,
          profile_version: f.source.profileVersion,
          artifact_ref: f.source.artifactRef,
          provenance: f.source.provenance,
          subject_id: f.source.subjectId,
          version_no: 1,
        }),
        expect.any(Function),
      );
      if (family === 'lms_capability_profile')
        expect(f.approvers.isNamedApprover).not.toHaveBeenCalled();
      else
        expect(f.approvers.isNamedApprover).toHaveBeenCalledWith(
          actor.schoolId,
          {
            lms_external_resource_registry: 'lms.external_resources',
            lms_transfer_limits: 'lms.transfer_limits',
          }[family],
          actor.personId,
          undefined,
        );
    });
    it('reads the current version without changing an earlier evaluation', async () => {
      const f = fixture(family);
      await expect(f.service.current(actor, family, NOW)).resolves.toBe(f.row);
      expect(f.store.append).not.toHaveBeenCalled();
    });
    it('returns an identical replay without a duplicate append', async () => {
      const f = fixture(family);
      f.store.findIntent.mockResolvedValue(f.row);
      await expect(f.service.publish(actor, f.command, NOW)).resolves.toBe(
        f.row,
      );
      expect(f.store.append).not.toHaveBeenCalled();
    });
    it.each(['actor_id', 'family', 'source_ref', 'reason'] as const)(
      'rejects changed replay %s',
      async (field) => {
        const f = fixture(family);
        f.store.findIntent.mockResolvedValue({ ...f.row, [field]: 'other' });
        await expect(
          f.service.publish(actor, f.command, NOW),
        ).rejects.toMatchObject({
          response: { code: 'GOVERNANCE_INTENT_CONFLICT' },
        });
      },
    );
    it('rejects changed replay base version', async () => {
      const f = fixture(family);
      f.store.findIntent.mockResolvedValue({ ...f.row, version_no: 2 });
      await expect(
        f.service.publish(actor, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_INTENT_CONFLICT' },
      });
    });
    it.each(['tenantId', 'schoolId', 'personId'] as const)(
      'rejects missing principal %s before reading data',
      async (field) => {
        const f = fixture(family);
        await expect(
          f.service.publish({ ...actor, [field]: '' }, f.command, NOW),
        ).rejects.toMatchObject({
          response: { code: 'GOVERNANCE_SCOPE_DENIED' },
        });
        expect(f.store.findIntent).not.toHaveBeenCalled();
      },
    );
    it('rejects sibling school even inside same tenant', async () => {
      const f = fixture(family);
      await expect(
        f.service.publish({ ...actor, schoolId: 'sibling' }, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_SCOPE_DENIED' },
      });
    });
    it.each([
      null,
      {
        version: 'profile-1',
        artifactRef: 'artifact-1',
        operationIds: new Set<string>(),
      },
    ])('refuses absent or uncatalogued admission %s', async (profile) => {
      const f = fixture(family);
      f.admission.current.mockResolvedValue(profile);
      await expect(
        f.service.publish(actor, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'RELEASE_OPERATION_NOT_AVAILABLE' },
      });
      expect(f.store.append).not.toHaveBeenCalled();
    });
    it.each(['intentId', 'sourceRef', 'reason'] as const)(
      'rejects empty command %s',
      async (field) => {
        const f = fixture(family);
        await expect(
          f.service.publish(actor, { ...f.command, [field]: ' ' }, NOW),
        ).rejects.toMatchObject({
          response: { code: 'GOVERNANCE_REQUEST_INVALID' },
        });
      },
    );
    it.each([-1, NaN, 0.5])('rejects invalid base %s', async (baseVersion) => {
      const f = fixture(family);
      await expect(
        f.service.publish(actor, { ...f.command, baseVersion }, NOW),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_REQUEST_INVALID' },
      });
    });
    it('does not invent a policy when no source is published', async () => {
      const f = fixture(family);
      f.sources.load.mockResolvedValue(null);
      await expect(
        f.service.publish(actor, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'PUBLISHED_SOURCE_REQUIRED' },
      });
    });
    it.each([
      'tenantId',
      'schoolId',
      'family',
      'profileVersion',
      'artifactRef',
    ] as const)('rejects source binding %s', async (field) => {
      const f = fixture(family);
      Object.assign(f.source, { [field]: 'other' });
      await expect(
        f.service.publish(actor, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_SOURCE_STALE' },
      });
    });
    it.each(['provenance', 'subjectId'] as const)(
      'requires source %s',
      async (field) => {
        const f = fixture(family);
        f.source[field] = '';
        await expect(
          f.service.publish(actor, f.command, NOW),
        ).rejects.toMatchObject({
          response: { code: 'GOVERNANCE_SOURCE_STALE' },
        });
      },
    );
    it.each([
      new Date('invalid'),
      new Date('2026-12-22T10:00:00Z'),
      new Date('2026-12-23T11:00:00Z'),
    ])('rejects invalid or outside effective window %s', async (now) => {
      const f = fixture(family);
      await expect(
        f.service.publish(actor, f.command, now),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_SOURCE_STALE' },
      });
    });
    it('refuses revoked evidence before writing (mutation sentinel)', async () => {
      const f = fixture(family);
      f.sources.isCurrent.mockResolvedValue(false);
      await expect(
        f.service.publish(actor, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_SOURCE_STALE' },
      });
      expect(f.store.append).not.toHaveBeenCalled();
    });
    it('appends explicit withdrawal without rewriting previous versions', async () => {
      const f = fixture(family);
      f.source.state = 'withdrawn';
      f.source.values = {};
      await f.service.publish(actor, f.command, NOW);
      expect(f.store.append).toHaveBeenCalledWith(
        actor,
        f.command,
        expect.objectContaining({ state: 'withdrawn', values: {} }),
        expect.any(Function),
      );
    });
    it('accepts an explicitly empty published set, not defaults', async () => {
      const f = fixture(family);
      f.source.values = { entries: [] };
      await f.service.publish(actor, f.command, NOW);
      expect(f.store.append).toHaveBeenCalledWith(
        actor,
        f.command,
        expect.objectContaining({ values: { entries: [] } }),
        expect.any(Function),
      );
    });
    it.each([
      {},
      { entries: 'bad' },
      { entries: [null] },
      { entries: Array(501).fill({}) },
    ])('rejects malformed or excessive entries', async (values) => {
      const f = fixture(family);
      f.source.values = values;
      await expect(
        f.service.publish(actor, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_VALUES_INVALID' },
      });
    });
    it('rejects duplicate semantic identities', async () => {
      const f = fixture(family);
      const entry =
        family === 'lms_capability_profile'
          ? capability
          : family === 'lms_external_resource_registry'
            ? destination
            : transfer;
      f.source.values = { entries: [entry, entry] };
      await expect(
        f.service.publish(actor, f.command, NOW),
      ).rejects.toMatchObject({
        response: { code: 'GOVERNANCE_DUPLICATE_ENTRY' },
      });
    });
    it('returns visible not-available when there is no current policy', async () => {
      const f = fixture(family);
      f.store.current.mockResolvedValue(null);
      await expect(f.service.current(actor, family, NOW)).rejects.toMatchObject(
        {
          response: {
            code: 'GOVERNANCE_POLICY_NOT_PUBLISHED',
            state: 'not_available',
          },
        },
      );
    });
    it.each(['withdrawn', 'profile', 'artifact', 'expired', 'revoked'])(
      'does not resurrect prior versions after %s',
      async (scenario) => {
        const f = fixture(family);
        if (scenario === 'withdrawn') f.row.state = 'withdrawn';
        if (scenario === 'profile') f.row.profile_version = 'old-profile';
        if (scenario === 'artifact') f.row.artifact_ref = 'old-artifact';
        if (scenario === 'expired') f.row.effective_to = NOW;
        if (scenario === 'revoked')
          f.sources.isCurrent.mockResolvedValue(false);
        await expect(
          f.service.current(actor, family, NOW),
        ).rejects.toMatchObject({
          response: { code: 'GOVERNANCE_VERSION_NOT_AVAILABLE' },
        });
      },
    );
    it('propagates indeterminate persistence failure rather than success', async () => {
      const f = fixture(family);
      f.store.append.mockRejectedValue(new Error('connection-lost'));
      await expect(f.service.publish(actor, f.command, NOW)).rejects.toThrow(
        'connection-lost',
      );
    });
    if (family !== 'lms_capability_profile') {
      it('requires a school-named approver, never an administrator role', async () => {
        const f = fixture(family);
        f.approvers.isNamedApprover.mockResolvedValue(false);
        await expect(
          f.service.publish(actor, f.command, NOW),
        ).rejects.toMatchObject({
          response: { code: 'NAMED_APPROVER_REQUIRED' },
        });
      });
      it('rejects self approval', async () => {
        const f = fixture(family);
        f.source.subjectId = actor.personId;
        await expect(
          f.service.publish(actor, f.command, NOW),
        ).rejects.toMatchObject({
          response: { code: 'GOVERNANCE_SELF_APPROVAL_DENIED' },
        });
      });
    }
  });
}

export function defaultCases() {
  it('module wiring has no permissive default adapter', async () => {
    expect(LmsGovernanceModule).toBeDefined();
    await expect(
      noGovernanceAdmission.current(actor.tenantId, actor.schoolId),
    ).resolves.toBeNull();
    await expect(
      noGovernanceSource.load(actor.tenantId, actor.schoolId, 'source-1'),
    ).resolves.toBeNull();
    await expect(
      noGovernanceSource.isCurrent(actor.tenantId, actor.schoolId, 'source-1'),
    ).resolves.toBe(false);
    await expect(
      noGovernanceStorage.maxBytesFor(
        actor.tenantId,
        actor.schoolId,
        'profile-1',
        'doc',
      ),
    ).resolves.toBeNull();
    await expect(
      noNamedLmsApprovers.isNamedApprover(
        actor.schoolId,
        'lms.transfer_limits',
        actor.personId,
      ),
    ).resolves.toBe(false);
    expect(record([])).toBe(false);
    expect(record(null)).toBe(false);
    expect(nonempty(1)).toBe(false);
  });
}
