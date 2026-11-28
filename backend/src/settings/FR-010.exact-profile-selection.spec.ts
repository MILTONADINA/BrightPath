import 'reflect-metadata';
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { CountryProfileSelectDto } from './dto/country-profiles.dto';
import {
  CountryProfilesService,
  type CountryProfileCaller,
} from './country-profiles.service';
import {
  assertCountryProfileCapability,
  selectCountryProfile,
  type CountryProfilePrincipal,
} from './country-profiles.helper';
import {
  COUNTRY_PROFILE_RELEASE_OPERATIONS,
  evaluateCountryProfileRelease,
} from './country-profiles-release.helper';
import {
  COUNTRY_PROFILE_CAPABILITIES,
  COUNTRY_PROFILE_CAPABILITY_GRANTS,
  holdsCountryProfileCapability,
  type CountryProfileCapabilityGrant,
} from '../common/capabilities/country-profiles.capabilities';
import type { PrismaService } from '../prisma/prisma.service';
import * as profileHelper from './country-profiles.helper';
import * as releaseHelper from './country-profiles-release.helper';

/**
 * Feature 11 FR-010 (BP-COUNTRY-PROFILE-EVIDENCE-001): a tenant selects one
 * exact profile version through an authorized operation, and selecting a
 * country activates no operation, provider or language.
 *
 * The real DTO, service, helpers, capability check and release adapter run;
 * only Prisma is a recording stand-in.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const LEAF = '22222222-2222-4222-8222-222222222222';
const OTHER_LEAF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const INTENT = '55555555-5555-4555-8555-555555555555';

/** Version 1 and 3 of GH exist; the caller asks for exactly version 2. */
const CATALOGUE = [1, 2, 3].map((version) => ({
  id: `gh-${version}`,
  country_code: 'GH',
  version,
  status: 'EVIDENCED',
  // Candidate languages and currency named by the profile: never activated.
  locales: ['en', 'tw', 'ee'],
  currencies: ['GHS'],
  rules: {},
}));

interface Call {
  model: string;
  method: string;
  args: any;
}

function recordingPrisma(): { client: PrismaService; calls: Call[] } {
  const calls: Call[] = [];
  const answer = (model: string, method: string, args: any) => {
    if (model === 'country_profile_versions' && method === 'findUnique') {
      const key = args?.where?.country_code_version;
      return (
        CATALOGUE.find(
          (p) =>
            p.country_code === key?.country_code && p.version === key?.version,
        ) ?? null
      );
    }
    if (model === 'country_profile_versions') {
      // Any "latest version of the country" lookup would get version 3.
      return method === 'findMany' ? CATALOGUE : CATALOGUE[2];
    }
    if (model === 'tenant_country_profile_selections' && method === 'create') {
      return { id: 'sel-1', effective_from: new Date(0), ...args.data };
    }
    if (method === 'findMany') return [];
    return null;
  };
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, method: string) => async (args: unknown) => {
          calls.push({ model: name, method, args });
          return answer(name, method, args);
        },
      },
    );
  const client: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, name: string) => {
        if (name === 'then') return undefined;
        if (name === '$transaction')
          return async (work: (tx: unknown) => unknown) => work(client);
        if (name === '$executeRaw')
          return async () => {
            calls.push({ model: '$executeRaw', method: 'lock', args: null });
            return 1;
          };
        return model(name);
      },
    },
  );
  return { client: client as never, calls };
}

const WRITE_METHODS =
  /^(create|createMany|update|updateMany|upsert|delete|deleteMany)/;

function dtoErrors(body: Record<string, unknown>): string[] {
  return validateSync(plainToInstance(CountryProfileSelectDto, body), {
    whitelist: true,
    forbidNonWhitelisted: true,
  }).map((e) => e.property);
}

/** Every backend source file outside specs (the scan stays inside backend/). */
function backendSources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return backendSources(path);
    return /\.ts$/.test(name) && !/\.(spec|test)\.ts$/.test(name) ? [path] : [];
  });
}

describe('Feature 11 FR-010 exact profile-version selection', () => {
  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-010: a tenant selects one exact profile version through an authorized operation, and selecting a country activates no operation, provider or language', async () => {
    // 1. One exact version: the operation names a country AND a version.
    expect(
      dtoErrors({ country_code: 'GH', version: 2, intent_id: INTENT }),
    ).toEqual([]);
    expect(dtoErrors({ country_code: 'GH', intent_id: INTENT })).toEqual([
      'version',
    ]);
    for (const version of [0, -1, 2.5, '2', 'latest', null]) {
      expect(
        dtoErrors({ country_code: 'GH', version, intent_id: INTENT }),
      ).toEqual(['version']);
    }
    for (const country_code of ['gh', 'GHA', 'GH*', '']) {
      expect(
        dtoErrors({ country_code, version: 2, intent_id: INTENT }),
      ).toEqual(['country_code']);
    }

    // 2. Authorized operation: the real service refuses before any read while
    // the release profile does not admit the operation (ADR-007 unaccepted).
    const denied = recordingPrisma();
    const caller: CountryProfileCaller = {
      tenantId: TENANT,
      actorId: ACTOR,
      requestedOrganizationId: LEAF,
    };
    await expect(
      new CountryProfilesService(denied.client).select(caller, {
        country_code: 'GH',
        version: 2,
        intent_id: INTENT,
      }),
    ).rejects.toMatchObject({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' });
    expect(denied.calls).toEqual([]);

    // The capability, not a role label, authorizes, at the caller's leaf only.
    const principal: CountryProfilePrincipal = {
      tenantId: TENANT,
      actorId: ACTOR,
      organizationId: LEAF,
      roleRows: [
        { role: 'admin', organization_id: LEAF },
        { role: 'principal', organization_id: null },
      ],
    };
    expect(COUNTRY_PROFILE_CAPABILITY_GRANTS).toEqual([]);
    expect(() =>
      assertCountryProfileCapability(
        principal,
        COUNTRY_PROFILE_CAPABILITIES.SELECT,
        COUNTRY_PROFILE_RELEASE_OPERATIONS.SELECT,
      ),
    ).toThrow(
      expect.objectContaining({ code: 'COUNTRY_PROFILE.CAPABILITY.REQUIRED' }),
    );
    const grants: CountryProfileCapabilityGrant[] = [
      {
        capability: COUNTRY_PROFILE_CAPABILITIES.SELECT,
        role: 'admin',
        receipt: 'owner-receipt-fixture',
      },
    ];
    const holds = (organizationId: string | null, capability: string) =>
      holdsCountryProfileCapability({
        capability,
        roleRows: [{ role: 'admin', organization_id: LEAF }],
        organizationId,
        grants,
      });
    expect(holds(LEAF, COUNTRY_PROFILE_CAPABILITIES.SELECT)).toBe(true);
    expect(holds(OTHER_LEAF, COUNTRY_PROFILE_CAPABILITIES.SELECT)).toBe(false);
    expect(holds(null, COUNTRY_PROFILE_CAPABILITIES.SELECT)).toBe(false);
    expect(holds(LEAF, COUNTRY_PROFILE_CAPABILITIES.LABELS_MANAGE)).toBe(false);
    expect(
      holdsCountryProfileCapability({
        capability: COUNTRY_PROFILE_CAPABILITIES.SELECT,
        roleRows: [{ role: 'admin', organization_id: LEAF }],
        organizationId: LEAF,
        grants: [{ ...grants[0], receipt: ' ' }],
      }),
    ).toBe(false);

    // The SERVICE operation itself requires the capability: with the release
    // gate stood open and the caller resolved to the role-only principal
    // above, select() refuses and writes nothing. (Removing the capability
    // check from CountryProfilesService.select makes this block fail.)
    const released = jest
      .spyOn(releaseHelper, 'assertCountryProfileOperationReleased')
      .mockImplementation(() => undefined);
    const resolved = jest
      .spyOn(profileHelper, 'resolveCountryProfilePrincipal')
      .mockResolvedValue(principal);
    try {
      const gated = recordingPrisma();
      await expect(
        new CountryProfilesService(gated.client).select(caller, {
          country_code: 'GH',
          version: 2,
          intent_id: INTENT,
        }),
      ).rejects.toMatchObject({ code: 'COUNTRY_PROFILE.CAPABILITY.REQUIRED' });
      expect(released).toHaveBeenCalledTimes(1);
      expect(resolved).toHaveBeenCalledTimes(1);
      expect(gated.calls.filter((c) => WRITE_METHODS.test(c.method))).toEqual(
        [],
      );
      expect(
        gated.calls.filter(
          (c) => c.model === 'tenant_country_profile_selections',
        ),
      ).toEqual([]);
    } finally {
      released.mockRestore();
      resolved.mockRestore();
    }

    // 3. The authorized write records exactly the requested version, read by
    // its exact (country, version) key, never "the latest for the country".
    const { client, calls } = recordingPrisma();
    const selection = await selectCountryProfile(client, principal, {
      country_code: 'GH',
      version: 2,
      intent_id: INTENT,
    });
    expect(selection).toMatchObject({ country_code: 'GH', version: 2 });
    const reads = calls.filter((c) => c.model === 'country_profile_versions');
    expect(reads).toEqual([
      {
        model: 'country_profile_versions',
        method: 'findUnique',
        args: {
          where: { country_code_version: { country_code: 'GH', version: 2 } },
        },
      },
    ]);
    const writes = calls.filter((c) => WRITE_METHODS.test(c.method));
    expect(writes.map((c) => `${c.model}.${c.method}`)).toEqual([
      'tenant_country_profile_selections.create',
      'audit_logs.create',
    ]);
    expect(writes[0].args.data).toMatchObject({
      tenant_id: TENANT,
      organization_id: LEAF,
      country_code: 'GH',
      version: 2,
    });
    for (const c of calls) {
      if (c.model === 'tenant_country_profile_selections') {
        const scope = c.method === 'create' ? c.args.data : c.args.where;
        expect(scope).toMatchObject({
          tenant_id: TENANT,
          organization_id: LEAF,
        });
      }
    }

    // 4. Activates nothing: no table but the selection and its audit fact is
    // touched (no release, feature, provider, locale or settings model), the
    // profile's candidate languages are written nowhere, and the release
    // decision for every operation is the same after the selection.
    expect([...new Set(calls.map((c) => c.model))].sort()).toEqual([
      '$executeRaw',
      'audit_logs',
      'country_profile_versions',
      'tenant_country_profile_selections',
    ]);
    expect(JSON.stringify(writes)).not.toMatch(/"(tw|ee)"/);
    for (const operation of Object.values(COUNTRY_PROFILE_RELEASE_OPERATIONS)) {
      expect(
        evaluateCountryProfileRelease(operation, Date.now()),
      ).toMatchObject({ executable: false, activates: false });
    }
    // No other backend module reads the selection, so no operation, provider
    // or language decision can depend on which country was selected.
    const srcRoot = join(__dirname, '..');
    const readers = backendSources(srcRoot)
      .filter((path) =>
        readFileSync(path, 'utf8').includes(
          'tenant_country_profile_selections',
        ),
      )
      .map((path) => relative(srcRoot, path));
    expect(readers).toEqual(['settings/country-profiles.helper.ts']);
  });
});
