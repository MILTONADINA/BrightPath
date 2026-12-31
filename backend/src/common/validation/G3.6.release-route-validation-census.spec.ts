import { getMetadataStorage } from 'class-validator';
import { BrightPathValidationPipe } from './brightpath-validation.pipe';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { LIST_A_OPERATION_IDS } from '../../auth/role-grants/first-school-role.catalogue';
import {
  type ResolvedBinding,
  type RouteArgument,
  resolveCatalogueBindings,
} from './g36-release-route-census.spec-helper';

/**
 * PREFLIGHT G3.6 (docs/release/V1_PREFLIGHT_EVIDENCE.md) and SECURITY_SPEC
 * section 1.4: every endpoint binds a whitelisted, forbidNonWhitelisted DTO
 * and validates each field before domain logic. The census runs over every
 * HTTP binding of the release operation catalogue (the only routes the V1
 * artifact may serve) through the live decorators and the one global pipe.
 * Gaps are asserted as exact NOT_PROVEN lists, never silently admitted.
 */
type Dto = new () => object;

const UNKNOWN_FIELD = 'g36UnknownField';
/** A nested shape no scalar, enum, format or nested-DTO rule accepts. */
const HOSTILE_VALUE = { g36: [] };
const SCALAR_TYPES: readonly unknown[] = [
  Object,
  String,
  Number,
  Boolean,
  Array,
];
/** The 55 list A rows; row 55 is appended defensively and deduplicated. */
const LIST_A_ROWS: readonly string[] = [
  ...new Set<string>([...LIST_A_OPERATION_IDS, 'BP-ENROLMENT-BATCH-001']),
];

const pipe = new BrightPathValidationPipe();
let resolved: ResolvedBinding[] = [];
let unresolvedCount = -1;

function wholeObjectArgs(): { binding: string; arg: RouteArgument }[] {
  return resolved.flatMap((r) =>
    r.args
      .filter((arg) => arg.key === undefined)
      .map((arg) => ({ binding: r.binding, arg })),
  );
}

function validatedProperties(dto: Dto): string[] {
  const metas = getMetadataStorage().getTargetValidationMetadatas(
    dto,
    '',
    true,
    false,
  );
  return [...new Set(metas.map((m) => m.propertyName))].sort();
}

async function rejection(
  value: unknown,
  arg: RouteArgument,
): Promise<DomainException | undefined> {
  try {
    await pipe.transform(value, {
      type: arg.source,
      metatype: arg.metatype as Dto,
      data: undefined,
    });
    return undefined;
  } catch (error) {
    return error instanceof DomainException ? error : undefined;
  }
}

function issuePaths(
  error: DomainException | undefined,
): { path: string; code: string }[] {
  return (error?.details?.fields ?? []) as { path: string; code: string }[];
}

beforeAll(async () => {
  const census = await resolveCatalogueBindings();
  resolved = census.resolved;
  unresolvedCount = census.unresolved.length;
}, 600000);

describe('G3.6 release catalogue route census', () => {
  it('resolves every HTTP catalogue binding to a live handler whose verb and path equal it', () => {
    const httpEntries = RELEASE_CATALOGUE_ENTRIES.filter((e) =>
      /^(GET|POST|PUT|PATCH|DELETE) \//.test(e.binding),
    );
    expect(unresolvedCount).toBe(0);
    expect(httpEntries.length).toBeGreaterThan(0);
    expect(resolved.map((r) => r.binding).sort()).toEqual(
      httpEntries.map((e) => e.binding).sort(),
    );
  });

  it('binds every whole-object @Body/@Query/@Param on a catalogue route to a class-validator DTO', () => {
    const args = wholeObjectArgs();
    expect(args.length).toBeGreaterThan(50);
    const undecorated = args
      .filter(
        ({ arg }) =>
          typeof arg.metatype !== 'function' ||
          SCALAR_TYPES.includes(arg.metatype) ||
          validatedProperties(arg.metatype as Dto).length === 0,
      )
      .map(({ binding, arg }) => `${binding} ${arg.source}`);
    expect(undecorated).toEqual([]);
  });

  it('rejects an unknown field on every such DTO, and a prototype-pollution key on every body/query DTO', async () => {
    const accepted: string[] = [];
    for (const { binding, arg } of wholeObjectArgs()) {
      const unknown = issuePaths(
        await rejection({ [UNKNOWN_FIELD]: 'x' }, arg),
      );
      if (
        !unknown.some(
          (i) =>
            i.path === UNKNOWN_FIELD &&
            i.code === ErrorCode.VALIDATION_FIELD_UNKNOWN,
        )
      ) {
        accepted.push(`${binding} ${arg.source} unknown`);
      }
      // Route params carry only the keys of the route template, so the
      // pollution probe applies to the client-shaped body and query only.
      if (arg.source === 'param') continue;
      const polluted = await rejection(
        JSON.parse('{"__proto__":{"g36":1}}'),
        arg,
      );
      if (polluted?.code !== ErrorCode.VALIDATION_FIELD_UNKNOWN)
        accepted.push(`${binding} ${arg.source} proto`);
    }
    expect(accepted).toEqual([]);
  });

  it('rejects a hostile nested shape in every validated field of every such DTO, naming that field', async () => {
    const unvalidated: string[] = [];
    for (const { binding, arg } of wholeObjectArgs()) {
      const dto = arg.metatype as Dto;
      for (const prop of validatedProperties(dto)) {
        // A5 contact_email is required for invitation-shaped setup tokens.
        // Exercise that branch, not its intentionally inapplicable legacy form.
        // Likewise the qualification fields that apply to one action only:
        // qualification_id to a withdrawal, the others to a grant.
        const branch: Record<string, object> = {
          WebCeremonyLinkCompleteDto: { token: 'a'.repeat(64) },
          // Each pricing payload applies to one kind only.
          PriceListDraftDto: {
            kind:
              prop === 'prices'
                ? 'price_list'
                : prop === 'terms'
                  ? 'trial_terms'
                  : 'region_map',
          },
          TvetAssessorQualificationRequestDto: {
            action: prop === 'qualification_id' ? 'withdraw' : 'grant',
          },
        };
        const conditional = branch[dto.name] ?? {};
        const issues = issuePaths(
          await rejection({ ...conditional, [prop]: HOSTILE_VALUE }, arg),
        );
        if (
          !issues.some((i) => i.path === prop || i.path.startsWith(`${prop}.`))
        ) {
          unvalidated.push(`${binding} ${dto.name}.${prop}`);
        }
      }
    }
    // The one opaque field: the signed release manifest is @IsObject only and
    // is verified by its signature downstream (release-control is outside this
    // task); the next test proves the pipe never rewrites it.
    expect(unvalidated).toEqual([
      'POST /api/v1/release-control/admissions ReleaseControlAdmitManifestDto.manifest',
    ]);
  });

  it('passes the opaque signed manifest through the strict pipe without rewriting a byte of it', async () => {
    const admit = resolved.find(
      (r) => r.binding === 'POST /api/v1/release-control/admissions',
    );
    const arg = admit?.args.find((a) => a.source === 'body');
    expect(arg).toBeDefined();
    const manifest = {
      b: [2, { z: 'x', a: null }],
      a: 'first',
      nested: { unknownKey: true },
    };
    const before = JSON.stringify(manifest);
    const out = (await pipe.transform(
      {
        intent_id: '00000000-0000-4000-8000-000000000001',
        target_tenant_id: '00000000-0000-4000-8000-000000000002',
        manifest,
      },
      { type: 'body', metatype: arg?.metatype as Dto, data: undefined },
    )) as { manifest: unknown };
    expect(JSON.stringify(out.manifest)).toBe(before);
  });

  it('validates every keyed string param at the boundary, never only inside the service', () => {
    // The seven keyed sync `:table`/`:id` params listed here as NOT_PROVEN
    // until 2026-11-28 are bound to src/sync/dto/sync-params.dto.ts.
    const keyedWithoutPipe = resolved
      .flatMap((r) =>
        r.args
          .filter((a) => a.key !== undefined && a.pipeCount === 0)
          .map((a) => `${r.binding} ${a.source}:${a.key}`),
      )
      .sort();
    expect(keyedWithoutPipe).toEqual([]);
  });

  it('NOT_PROVEN: list A rows with no HTTP binding of their own in the release catalogue', () => {
    // These rows cannot have their DTO validation proven by this census:
    // some are served under BP-RELEASE-TCB-001 bindings (web-session login,
    // refresh, logout), which the census does cover, and the rest have no
    // catalogue binding at all. Each stays NOT_PROVEN until it has one.
    // Batch 85 now binds restrict, own-session reads, current publication
    // policy and journey signals. The census above validates those DTOs too.
    expect(LIST_A_ROWS.length).toBe(55);
    const bound = new Set(resolved.map((r) => r.requirementId));
    expect(LIST_A_ROWS.filter((row) => !bound.has(row))).toEqual([
      'BP-TENANT-PROVISION-001',
      'BP-PRINCIPAL-BIND-001',
      'BP-IDENTITY-PASSWORD-001',
      'BP-IDENTITY-RECOVERY-001',
      'BP-SESSION-REFRESH-001',
      'BP-SESSION-REVOKE-001',

      'BP-ATTENDANCE-CAPTURE-001',
      'BP-STATEMENT-VIEW-001',
      'BP-REPORT-VIEW-001',
      'BP-AUDIT-WRITE-001',
      'BP-AUDIT-SEARCH-001',
      'BP-LEARNER-ONBOARD-BATCH-001',

      'BP-SESSION-ELEVATE-001',
      'BP-CRASH-EVENT-001',
    ]);
  });

  it.each([
    [
      'BP-TENANT-RESTRICT-001',
      'POST /api/v1/platform/tenants/:tenantId/restrictions',
    ],
    ['BP-SESSION-CREATE-001', 'GET /api/v1/auth/roles'],
    [
      'BP-ASSESSMENT-POLICY-001',
      'GET /api/v1/academic-publication/policy/current',
    ],
    ['BP-OPS-SIGNAL-001', 'GET /api/v1/ops/signals/:journey'],
  ])(
    'proves the newly bound %s row at %s instead of exempting it',
    (requirementId, binding) => {
      expect(
        resolved.find((row) => row.binding === binding)?.requirementId,
      ).toBe(requirementId);
    },
  );
});
