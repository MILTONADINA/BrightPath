import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  verifyReleaseBuild,
  type ReleaseBuildContract,
  type ReleaseBuildObservation,
} from './adr007-release-build.helper';

function fixture(): {
  contract: ReleaseBuildContract;
  observed: ReleaseBuildObservation;
} {
  const root = { ...RELEASE_CATALOGUE_ENTRIES[0], dependencies: [] };
  const candidate = {
    ...root,
    catalogue_operation_id: 'candidate.health.readiness',
    binding: 'GET /api/v1/candidate',
  };
  const alias = { ...root, binding: 'GET /api/v1/health-alias' };
  return {
    contract: {
      entries: [root, alias, candidate],
      allowlist: [root.catalogue_operation_id],
      artifactMembers: ['backend'],
    },
    observed: {
      compiled: [root, alias].map(({ binding, artifact_member }) => ({
        binding,
        artifact_member,
      })),
      router: [root.binding, alias.binding],
      discovery: [root.catalogue_operation_id],
      published: [root.catalogue_operation_id],
    },
  };
}

it('RELEASE-AUTH-AC-001 accepts a proper admitted subset with the complete catalogue and all aliases', () => {
  const { contract, observed } = fixture();
  expect(verifyReleaseBuild(contract, observed)).toEqual([]);
  expect(contract.entries).toHaveLength(3);
  expect(contract.allowlist).toHaveLength(1);
});

it.each(['router', 'discovery', 'published', 'compiled'] as const)(
  'RELEASE-AUTH-AC-001 refuses a non-admitted catalogue operation on %s',
  (surface) => {
    const { contract, observed } = fixture();
    const candidate = contract.entries[2];
    const value =
      surface === 'router' || surface === 'compiled'
        ? candidate.binding
        : candidate.catalogue_operation_id;
    if (surface === 'compiled') {
      observed.compiled = [
        ...observed.compiled,
        {
          binding: value,
          artifact_member: candidate.artifact_member,
        },
      ];
    } else observed[surface] = [...observed[surface], value];
    expect(verifyReleaseBuild(contract, observed)).toContain(
      `${surface.toUpperCase()}:EXTRA:${value}`,
    );
  },
);

it.each(['router', 'discovery', 'published', 'compiled'] as const)(
  'RELEASE-AUTH-AC-001 refuses an admitted operation missing from %s',
  (surface) => {
    const { contract, observed } = fixture();
    observed[surface] = [];
    const value =
      surface === 'router' || surface === 'compiled'
        ? contract.entries[0].binding
        : contract.entries[0].catalogue_operation_id;
    expect(verifyReleaseBuild(contract, observed)).toContain(
      `${surface.toUpperCase()}:MISSING:${value}`,
    );
  },
);

it('RELEASE-AUTH-AC-001 refuses unknown and duplicate allowlist identities against the complete catalogue', () => {
  const { contract, observed } = fixture();
  contract.allowlist = [...contract.allowlist, 'unknown.catalogue.operation'];
  expect(verifyReleaseBuild(contract, observed)).toContain(
    'ALLOWLIST:UNKNOWN_RELEASE_OPERATION:unknown.catalogue.operation',
  );
  contract.allowlist = [contract.allowlist[0], contract.allowlist[0]];
  expect(verifyReleaseBuild(contract, observed)).toContain(
    'ALLOWLIST:DUPLICATE_RELEASE_OPERATION',
  );
});

it('RELEASE-AUTH-AC-001 only admitted dependencies must be released but excluded contracts remain validated', () => {
  const { contract, observed } = fixture();
  const child = {
    ...contract.entries[2],
    catalogue_operation_id: 'candidate.health.child',
    binding: 'GET /api/v1/candidate-child',
  };
  contract.entries = [
    ...contract.entries.slice(0, 2),
    { ...contract.entries[2], dependencies: [child.catalogue_operation_id] },
    child,
  ];
  expect(verifyReleaseBuild(contract, observed)).toEqual([]);
  contract.entries = [
    ...contract.entries.slice(0, 2),
    { ...contract.entries[2], acceptance_ids: [] },
  ];
  expect(
    verifyReleaseBuild(contract, observed).some((finding) =>
      finding.startsWith('INCOMPLETE_METADATA:'),
    ),
  ).toBe(true);
});

it('RELEASE-AUTH-AC-001 accepts an empty release only with empty observations', () => {
  const { contract } = fixture();
  contract.allowlist = [];
  expect(
    verifyReleaseBuild(contract, {
      compiled: [],
      router: [],
      discovery: [],
      published: [],
    }),
  ).toEqual([]);
});
