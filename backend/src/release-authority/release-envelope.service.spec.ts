import { Logger } from '@nestjs/common';
import {
  FIXTURE_DEPLOYMENT,
  FIXTURE_NOW,
  PROBE_OPERATION,
  PUBLIC_OPERATION,
  SECOND_TENANT_OPERATION,
  TENANT_OPERATION,
  fixtureClassifications,
  fixtureContracts,
  fixtureKey,
  manifestDocument,
  signManifest,
  verifiedPolicy,
} from '../../test/support/release-authority-fixture';
import * as catalogueModule from './operation-catalogue';
import type {
  ControlPlaneSnapshot,
  ReleaseAuthoritySources,
} from './release-authority-sources';
import {
  type ReleaseDecision,
  ReleaseEnvelopeService,
} from './release-envelope.service';
import { NO_TRUST_ROOT } from './release-trust';

const split = (id: string): [string, string] => {
  const [, className, handlerName] = id.split('.');
  return [className, handlerName];
};

/** INV-AUTHZ-031 / INV-AUTHZ-032: stage-one release admission. */
describe('release envelope with the reviewed lock closed (INV-AUTHZ-032)', () => {
  const sources = {
    deploymentIdentity: jest.fn(),
    bootPolicy: jest.fn(),
    controlPlaneSnapshot: jest.fn(),
    now: jest.fn(),
  };
  const envelope = new ReleaseEnvelopeService(sources);

  afterEach(() => jest.restoreAllMocks());

  it('refuses every catalogued handler synchronously without reading any source', async () => {
    const http = [
      ...catalogueModule.operationCatalogue().entries.values(),
    ].filter((entry) => entry.kind === 'HTTP_ROUTE');
    expect(http.length).toBeGreaterThanOrEqual(1500);
    for (const entry of http) {
      const [className, handlerName] = split(entry.id);
      expect(envelope.precheck(className, handlerName)).toEqual({
        admitted: false,
        reason: 'ACTIVATION_LOCKED',
      });
    }
    await expect(
      envelope.admitAtIngress(...split(PUBLIC_OPERATION)),
    ).resolves.toEqual({
      admitted: false,
      reason: 'ACTIVATION_LOCKED',
    });
    for (const source of Object.values(sources))
      expect(source).not.toHaveBeenCalled();
  });

  it('answers no discovery projection while the lock is closed', async () => {
    await expect(
      envelope.admittedOperations({
        admitted: true,
        operationId: PUBLIC_OPERATION,
        manifestDigest: `sha256:${'a'.repeat(64)}`,
        generation: 1,
      }),
    ).resolves.toBeNull();
    for (const source of Object.values(sources))
      expect(source).not.toHaveBeenCalled();
  });

  it('refuses an uncatalogued handler before the lock is consulted', () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    expect(envelope.precheck('GhostController', 'handler')).toEqual({
      admitted: false,
      reason: 'OPERATION_NOT_CATALOGUED',
    });
    expect(warn).toHaveBeenCalled();
  });

  it('refuses everything when the deployed catalogue is corrupt', () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(catalogueModule, 'operationCatalogue').mockImplementation(() => {
      throw new catalogueModule.OperationCatalogueError('corrupt');
    });
    expect(envelope.precheck(...split(PUBLIC_OPERATION))).toEqual({
      admitted: false,
      reason: 'CATALOGUE_CORRUPT',
    });
  });
});

describe('release envelope with the lock opened in an isolated registry (INV-AUTHZ-032)', () => {
  const approver = fixtureKey('approver-one');
  const policy = verifiedPolicy([approver]);
  const enabled = [PUBLIC_OPERATION, TENANT_OPERATION];
  const classifications = {
    ...fixtureClassifications(
      [TENANT_OPERATION, SECOND_TENANT_OPERATION],
      'TENANT',
    ),
    ...fixtureClassifications([PUBLIC_OPERATION], 'PUBLICATION'),
  };
  const contracts = fixtureContracts([...enabled, SECOND_TENANT_OPERATION]);
  const baseline = signManifest(manifestDocument(), [approver]);
  const cohortManifest = signManifest(
    manifestDocument({
      manifest_id: 'first-school-cohort',
      selector: { kind: 'COHORT', cohort_id: 'first-school', revision: 1 },
    }),
    [approver],
  );
  const healthySnapshot: ControlPlaneSnapshot = {
    generation: 3,
    records: [{ signed: baseline, state: 'ENABLED', generation: 3 }],
  };

  let Envelope: typeof ReleaseEnvelopeService;
  // The isolated registry loads its own @nestjs/common, so spy on that Logger.
  let IsolatedLogger: typeof Logger;
  beforeAll(() => {
    jest.isolateModules(() => {
      jest.doMock('./release-activation-lock', () => ({
        RELEASE_ENVELOPE_ACTIVATION: 'OPEN_ADR_007_ACCEPTED',
      }));
      jest.doMock('./operation-classifications', () => ({
        ...jest.requireActual('./operation-classifications'),
        OPERATION_CLASSIFICATIONS: classifications,
      }));
      jest.doMock('./registry/operation-contracts', () => ({
        ...jest.requireActual('./registry/operation-contracts'),
        OPERATION_CONTRACTS: contracts,
      }));
      ({
        ReleaseEnvelopeService: Envelope,
      } = require('./release-envelope.service'));
      ({ Logger: IsolatedLogger } = require('@nestjs/common'));
    });
  });
  beforeEach(() => {
    jest.spyOn(IsolatedLogger.prototype, 'warn').mockImplementation();
    jest.spyOn(IsolatedLogger.prototype, 'error').mockImplementation();
  });
  afterEach(() => jest.restoreAllMocks());

  const sources = (
    patch: Partial<ReleaseAuthoritySources> = {},
    snapshot: ControlPlaneSnapshot | null = healthySnapshot,
  ): ReleaseAuthoritySources => ({
    deploymentIdentity: () => FIXTURE_DEPLOYMENT,
    bootPolicy: () => ({ state: 'VERIFIED', policy }),
    controlPlaneSnapshot: () => Promise.resolve(snapshot),
    now: () => FIXTURE_NOW,
    ...patch,
  });
  const decide = (
    id: string,
    patch: Partial<ReleaseAuthoritySources> = {},
    snapshot: ControlPlaneSnapshot | null = healthySnapshot,
  ): Promise<ReleaseDecision> =>
    new Envelope(sources(patch, snapshot)).admitAtIngress(...split(id));
  const denied = (reason: string) => ({ admitted: false, reason });

  it('admits a PUBLICATION operation the single verified ENABLED baseline enables', async () => {
    await expect(decide(PUBLIC_OPERATION)).resolves.toEqual({
      admitted: true,
      operationId: PUBLIC_OPERATION,
      manifestDigest: expect.stringMatching(/^sha256:[0-9a-f]{64}$/),
      generation: 3,
    });
  });

  it('never admits a TENANT or SCHOOL operation at stage one, even with no cohort staged', async () => {
    // Stage two (post-authentication selection and the fence recheck before
    // the handler and the first byte) does not exist, so a cohort-free
    // ENABLED baseline cannot open a tenant-scoped operation by itself.
    expect(
      healthySnapshot.records.every((record) => record.state === 'ENABLED'),
    ).toBe(true);
    await expect(decide(TENANT_OPERATION)).resolves.toEqual(
      denied('REQUIRES_PRINCIPAL_SCOPE'),
    );
  });

  it.each([
    [
      'a throwing deployment identity',
      {
        deploymentIdentity: () => {
          throw new TypeError('identity');
        },
      },
    ],
    [
      'a throwing boot-policy source',
      {
        bootPolicy: () => {
          throw new RangeError('policy');
        },
      },
    ],
    [
      'a throwing clock',
      {
        now: () => {
          throw new Error('clock');
        },
      },
    ],
    [
      'a control-plane read that throws before returning a promise',
      {
        controlPlaneSnapshot: () => {
          throw new Error('store');
        },
      },
    ],
  ])(
    'denies with a typed reason, never throws, on %s',
    async (_label, patch) => {
      await expect(
        decide(PUBLIC_OPERATION, patch as Partial<ReleaseAuthoritySources>),
      ).resolves.toEqual(denied('RELEASE_SOURCE_FAILED'));
    },
  );

  it('logs only the error class of a failing source', async () => {
    const error = jest
      .spyOn(IsolatedLogger.prototype, 'error')
      .mockImplementation();
    await decide(PUBLIC_OPERATION, {
      deploymentIdentity: () => {
        throw new TypeError('secret-bearing message');
      },
    });
    expect(error).toHaveBeenCalledWith(
      'Release authority source failed (TypeError)',
    );
  });

  it('denies a catalogued operation the manifest does not enable', async () => {
    await expect(decide(SECOND_TENANT_OPERATION)).resolves.toEqual(
      denied('OPERATION_NOT_ENABLED'),
    );
  });

  it('denies a control-plane probe on the profile path', async () => {
    await expect(decide(PROBE_OPERATION)).resolves.toEqual(
      denied('CONTROL_PLANE_OPERATION'),
    );
  });

  it.each([
    [
      'no deployment identity',
      { deploymentIdentity: () => null },
      'DEPLOYMENT_IDENTITY_UNAVAILABLE',
    ],
    [
      'no trust root',
      { bootPolicy: () => NO_TRUST_ROOT },
      'TRUST_ROOT_UNAVAILABLE',
    ],
    [
      'an invalid trust root',
      { bootPolicy: () => ({ state: 'INVALID' as const, reason: 'x' }) },
      'TRUST_ROOT_INVALID',
    ],
    [
      'a failing control-plane read',
      { controlPlaneSnapshot: () => Promise.reject(new Error('down')) },
      'CONTROL_PLANE_UNAVAILABLE',
    ],
    [
      'a manifest bound to another commit',
      {
        deploymentIdentity: () => ({
          ...FIXTURE_DEPLOYMENT,
          commitSha: 'b'.repeat(40),
        }),
      },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
    [
      'a clock past the manifest window',
      { now: () => new Date('2027-06-01T00:00:00.000Z') },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
  ])('denies with %s', async (_label, patch, reason) => {
    await expect(decide(PUBLIC_OPERATION, patch)).resolves.toEqual(
      denied(reason),
    );
  });

  it.each([
    ['an unavailable control plane', null, 'CONTROL_PLANE_UNAVAILABLE'],
    [
      'a forged selectable row',
      {
        generation: 3,
        records: [
          {
            signed: signManifest(manifestDocument(), [fixtureKey('stranger')]),
            state: 'ENABLED' as const,
            generation: 3,
          },
        ],
      },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
    [
      'an unknown activation state',
      {
        generation: 3,
        records: [{ signed: baseline, state: 'LIVE' as never, generation: 3 }],
      },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
    [
      'a fractional row generation',
      {
        generation: 3,
        records: [
          { signed: baseline, state: 'ENABLED' as const, generation: 1.5 },
        ],
      },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
    [
      'a negative fence generation',
      { generation: -1, records: healthySnapshot.records },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
    [
      'records that are not a list',
      { generation: 3, records: null as never },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
    [
      'a null row',
      { generation: 3, records: [null as never] },
      'CONTROL_PLANE_INADMISSIBLE',
    ],
    [
      'two overlapping baselines',
      {
        generation: 3,
        records: [
          ...healthySnapshot.records,
          {
            signed: signManifest(
              manifestDocument({ manifest_id: 'other-baseline' }),
              [approver],
            ),
            state: 'ENABLED' as const,
            generation: 2,
          },
        ],
      },
      'AMBIGUOUS_PROFILE',
    ],
    [
      'only a disabled manifest',
      {
        generation: 3,
        records: [
          { signed: baseline, state: 'DISABLED' as const, generation: 3 },
        ],
      },
      'NO_SELECTABLE_PROFILE',
    ],
    [
      'a staged cohort manifest without a server cohort assignment',
      {
        generation: 3,
        records: [
          { signed: cohortManifest, state: 'STAGED' as const, generation: 3 },
        ],
      },
      'NO_SELECTABLE_PROFILE',
    ],
    [
      'a row generation ahead of the fence',
      {
        generation: 3,
        records: [
          { signed: baseline, state: 'ENABLED' as const, generation: 4 },
        ],
      },
      'FENCE_STALE',
    ],
  ])('denies with %s', async (_label, snapshot, reason) => {
    await expect(
      decide(PUBLIC_OPERATION, {}, snapshot as ControlPlaneSnapshot | null),
    ).resolves.toEqual(denied(reason));
  });

  it('ignores a garbage terminal row, which can authorize nothing', async () => {
    const snapshot: ControlPlaneSnapshot = {
      generation: 3,
      records: [
        ...healthySnapshot.records,
        { signed: 'garbage', state: 'REVOKED', generation: 1 },
      ],
    };
    await expect(decide(PUBLIC_OPERATION, {}, snapshot)).resolves.toEqual(
      expect.objectContaining({ admitted: true }),
    );
  });

  it('does not decide a tenant operation from unscoped context while a cohort is staged', async () => {
    const snapshot: ControlPlaneSnapshot = {
      generation: 3,
      records: [
        ...healthySnapshot.records,
        { signed: cohortManifest, state: 'STAGED', generation: 3 },
      ],
    };
    await expect(decide(TENANT_OPERATION, {}, snapshot)).resolves.toEqual(
      denied('REQUIRES_PRINCIPAL_SCOPE'),
    );
    await expect(decide(PUBLIC_OPERATION, {}, snapshot)).resolves.toEqual(
      expect.objectContaining({ admitted: true }),
    );
  });

  describe('discovery recheck (INV-AUTHZ-033)', () => {
    const admitted = async (
      snapshot: ControlPlaneSnapshot = healthySnapshot,
    ): Promise<ReleaseDecision> => decide(PUBLIC_OPERATION, {}, snapshot);
    const operationsFor = (
      decision: ReleaseDecision,
      snapshot: ControlPlaneSnapshot = healthySnapshot,
    ) => new Envelope(sources({}, snapshot)).admittedOperations(decision);

    it('returns the enabled operations stage one admits, for the same manifest and generation', async () => {
      // TENANT_OPERATION is enabled but refused at stage one, so it is never
      // advertised: discovery must not list what the server would deny.
      expect(enabled).toContain(TENANT_OPERATION);
      await expect(operationsFor(await admitted())).resolves.toEqual([
        PUBLIC_OPERATION,
      ]);
    });

    it('returns nothing for a denied decision', async () => {
      await expect(
        operationsFor({ admitted: false, reason: 'OPERATION_NOT_ENABLED' }),
      ).resolves.toBeNull();
    });

    it('returns nothing once the generation advanced or the manifest changed', async () => {
      const decision = await admitted();
      await expect(
        operationsFor(decision, { ...healthySnapshot, generation: 4 }),
      ).resolves.toBeNull();
      const successor = signManifest(
        manifestDocument({ manifest_id: 'successor-baseline' }),
        [approver],
      );
      await expect(
        operationsFor(decision, {
          generation: 3,
          records: [{ signed: successor, state: 'ENABLED', generation: 3 }],
        }),
      ).resolves.toBeNull();
      await expect(
        operationsFor(decision, { generation: 3, records: [] }),
      ).resolves.toBeNull();
    });

    it('returns nothing while a staged cohort is live', async () => {
      const decision = await admitted();
      await expect(
        operationsFor(decision, {
          generation: 3,
          records: [
            ...healthySnapshot.records,
            { signed: cohortManifest, state: 'STAGED', generation: 3 },
          ],
        }),
      ).resolves.toBeNull();
    });
  });

  it('logs a denial reason without request data', async () => {
    const warn = jest
      .spyOn(IsolatedLogger.prototype, 'warn')
      .mockImplementation();
    await decide(SECOND_TENANT_OPERATION);
    expect(warn).toHaveBeenCalledWith(
      'Release envelope denied an operation: OPERATION_NOT_ENABLED',
    );
  });
});
