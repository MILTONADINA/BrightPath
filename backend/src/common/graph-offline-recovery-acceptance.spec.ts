// Spec: features/feature-28-offline-recovery.md - D5 acceptance for
// BP-COUNTRY-PROFILE-EVIDENCE-001 (AC-001, AC-002) plus FR-004 (the
// unsupported requirement stays open in the register and graph tasks).
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DomainException } from './errors/domain.exception';
import {
  OFFLINE_RECOVERY_OPERATIONS,
  evaluateSupportClaim,
  filterAdmittedOperations,
  resolveOperationLink,
  type OfflineRecoveryEvidenceCohort,
  type OfflineRecoveryPolicyInput,
} from './graph-offline-recovery-policy-helper';
import {
  ProfileAdmissionPolicy,
  type OfflineRecoveryPrisma,
} from '../offline/offline-recovery.helper';

// The canonical backend run mounts only backend/, so the register row and the
// bound task ids are bundled as fixtures. When the repository files are present
// (local checkout) the live files are read and must still match the fixture,
// so removing the row, closing it or unbinding a task fails here.
const REPO_ROOT = resolve(__dirname, '../../..');
const LIVE_REGISTER = resolve(
  REPO_ROOT,
  'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);
const LIVE_TASKS = resolve(
  REPO_ROOT,
  'docs/product/PRODUCT_DEVELOPMENT_TASKS.json',
);
const FIXTURE_REGISTER = join(
  __dirname,
  'fixtures/bp-country-profile-evidence-001.register.csv',
);
const FIXTURE_TASKS = join(
  __dirname,
  'fixtures/bp-country-profile-evidence-001.tasks.json',
);
const REQUIREMENT = 'BP-COUNTRY-PROFILE-EVIDENCE-001';
const NOW = new Date('2026-11-10T08:00:00.000Z');
const FROM = new Date('2026-11-01T00:00:00.000Z');
const PROFILE = 'FIXTURE_KE_PRIMARY_DAY_V1';

const KENYA_COHORT: OfflineRecoveryEvidenceCohort = {
  cohortId: 'cohort-ke-primary-day-fixture',
  countryCode: 'KE',
  institutionType: 'primary_day',
  recruitment: 'synthetic fixture school',
  setting: 'primary day school',
  device: 'low-end Android fixture',
  language: 'English',
  limitations: 'synthetic; not a production cohort',
};

function kenyaInput(): OfflineRecoveryPolicyInput {
  const verdict = evaluateSupportClaim(
    {
      profileId: PROFILE,
      countryCode: 'KE',
      institutionType: 'primary_day',
      operations: [
        'offline.pack.list',
        'offline.pack.download',
        'offline.preload',
        'sync.replay',
      ],
      evidenceCohortId: KENYA_COHORT.cohortId,
    },
    [KENYA_COHORT],
    FROM,
    1,
    NOW,
  );
  if (!verdict.accepted) throw new Error('fixture claim must be accepted');
  return {
    version: 1,
    profileId: PROFILE,
    activating: true,
    profileGeneration: 1,
    tuples: verdict.tuples,
    cohorts: [KENYA_COHORT],
  };
}

/** Two tenants, each with one leaf school; tenant and school read by id. */
function tenantPrisma(countryCode: string, institutionType: string) {
  return {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ country_code: countryCode }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'teacher', organization_id: 'org-1' }]),
    },
    schools: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { organization_id: 'org-1', type: institutionType },
        ]),
      findFirst: jest.fn().mockResolvedValue({ type: institutionType }),
    },
  } as unknown as OfflineRecoveryPrisma;
}

async function outcome(promise: Promise<void>): Promise<unknown> {
  try {
    await promise;
    return 'admitted';
  } catch (error) {
    if (error instanceof DomainException) {
      return { status: error.getStatus(), body: error.getResponse() };
    }
    throw error;
  }
}

const UNAVAILABLE = {
  status: 404,
  body: {
    code: 'RELEASE.OPERATION.DISABLED',
    message: 'This operation is not available.',
    details: null,
  },
};

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      cells.push(cell);
      cell = '';
    } else cell += ch;
  }
  cells.push(cell);
  return cells;
}

function rowFrom(text: string): Record<string, string> {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const header = parseCsvLine(lines[0]);
  const rows = lines
    .slice(1)
    .map(parseCsvLine)
    .filter((cells) => cells[header.indexOf('requirement_id')] === REQUIREMENT);
  expect(rows).toHaveLength(1);
  return Object.fromEntries(header.map((h, i) => [h, rows[0][i]]));
}

function registerRow(): Record<string, string> {
  const fixture = rowFrom(readFileSync(FIXTURE_REGISTER, 'utf8'));
  if (existsSync(LIVE_REGISTER)) {
    expect(rowFrom(readFileSync(LIVE_REGISTER, 'utf8'))).toEqual(fixture);
  }
  return fixture;
}

interface TaskCatalogue {
  tasks: { id: string; requirement_ids: number[] }[];
  tables: { requirements: string[] };
}

function boundTaskIds(): string[] {
  const fixture = (
    JSON.parse(readFileSync(FIXTURE_TASKS, 'utf8')) as { bound_tasks: string[] }
  ).bound_tasks;
  if (existsSync(LIVE_TASKS)) {
    const catalogue = JSON.parse(
      readFileSync(LIVE_TASKS, 'utf8'),
    ) as TaskCatalogue;
    const index = catalogue.tables.requirements.indexOf(REQUIREMENT);
    expect(index).toBeGreaterThanOrEqual(0);
    const live = catalogue.tasks
      .filter((t) => t.requirement_ids.includes(index))
      .map((t) => t.id)
      .filter((id) => id.endsWith('-BPA-OFFLINE-RECOVERY'))
      .sort();
    expect(live).toEqual([...fixture].sort());
  }
  return fixture;
}

describe('graph offline-recovery acceptance', () => {
  it('acceptance: BP-COUNTRY-PROFILE-EVIDENCE-AC-001: A passing Kenyan school/provider cohort cannot enable another country or institution variant', async () => {
    const input = kenyaInput();
    // Claims for a second country and a university variant using the Kenyan
    // cohort are refused; the Kenyan claim is unchanged.
    for (const [countryCode, institutionType] of [
      ['UG', 'primary_day'],
      ['KE', 'university'],
    ]) {
      expect(
        evaluateSupportClaim(
          {
            profileId: PROFILE,
            countryCode,
            institutionType,
            operations: ['offline.preload'],
            evidenceCohortId: KENYA_COHORT.cohortId,
          },
          [KENYA_COHORT],
          FROM,
          1,
          NOW,
        ).accepted,
      ).toBe(false);
    }
    expect(kenyaInput()).toEqual(input);
    for (const tuple of input.tuples) {
      expect(tuple.evidenceCohortId).toBe(KENYA_COHORT.cohortId);
      expect(OFFLINE_RECOVERY_OPERATIONS).toContain(tuple.operation);
    }

    // Requests in separate tenants, each profile derived from its record.
    const kenya = new ProfileAdmissionPolicy(
      tenantPrisma('KE', 'primary_day'),
      input,
      () => NOW,
    );
    const secondCountry = new ProfileAdmissionPolicy(
      tenantPrisma('UG', 'primary_day'),
      input,
      () => NOW,
    );
    const university = new ProfileAdmissionPolicy(
      tenantPrisma('KE', 'university'),
      input,
      () => NOW,
    );
    for (const operation of OFFLINE_RECOVERY_OPERATIONS) {
      await expect(
        outcome(secondCountry.assertForActor('tenant-ug', 'u-ug', operation)),
      ).resolves.toEqual(UNAVAILABLE);
      await expect(
        outcome(university.assertForActor('tenant-uni', 'u-uni', operation)),
      ).resolves.toEqual(UNAVAILABLE);
    }
    await expect(
      outcome(kenya.assertForActor('tenant-ke', 'u-ke', 'offline.preload')),
    ).resolves.toBe('admitted');
  });

  // NOT the D5 AC-002 anchor: the generated TypeScript/Dart lists are not yet
  // projected to admitted operations (pinned generators, LB-09), so this case
  // proves only the runtime paths of US-28.2.
  it('US-28.2 runtime paths: search projection, deep link, manifest and preload answer the typed unavailable outcome', async () => {
    const input = kenyaInput();
    const unsupportedKey = {
      countryCode: 'UG',
      institutionType: 'primary_day',
      profileId: PROFILE,
    };
    // Search / generated operation projection: 0 entries for the profile.
    expect(
      filterAdmittedOperations(
        [...OFFLINE_RECOVERY_OPERATIONS, 'OP-X'],
        (op) => op,
        input.tuples,
        input.cohorts,
        unsupportedKey,
        NOW,
      ),
    ).toEqual([]);
    // Deep link: identical to an unknown operation, no profile named.
    const link = resolveOperationLink(
      'offline.pack.download',
      input.tuples,
      input.cohorts,
      unsupportedKey,
      NOW,
    );
    expect(link).toEqual(
      resolveOperationLink(
        'OP-X',
        input.tuples,
        input.cohorts,
        unsupportedKey,
        NOW,
      ),
    );
    expect(JSON.stringify(link)).not.toContain(PROFILE);
    // Manifest and preload requests answer the typed unavailable outcome.
    const policy = new ProfileAdmissionPolicy(
      tenantPrisma('UG', 'primary_day'),
      input,
      () => NOW,
    );
    for (const operation of ['offline.pack.list', 'offline.preload'] as const) {
      await expect(
        outcome(policy.assertForActor('tenant-ug', 'u-ug', operation)),
      ).resolves.toEqual(UNAVAILABLE);
    }
    // The requirement stays in the register and graph with open evidence.
    const row = registerRow();
    expect(row.profile_id).toBe('FULL_SCOPE_PROPOSAL_UNAPPROVED');
    expect(
      Object.entries(row).filter(
        ([k, v]) => k.startsWith('BP_GLOBAL_AC_') && v === 'PENDING',
      ).length,
    ).toBeGreaterThan(0);
    expect(boundTaskIds().length).toBeGreaterThan(0);
  });
});

describe('FR-004 the unsupported-country requirement stays open with visibly unmet evidence', () => {
  it('BP-COUNTRY-PROFILE-EVIDENCE-001 FR-004: keeps the register row in the full-scope proposal profile with both acceptance ids, PENDING cells and bound D1..D5 tasks', () => {
    const row = registerRow();
    expect(row.record_kind).toBe('CONTROL_PREREQUISITE');
    expect(row.profile_id).toBe('FULL_SCOPE_PROPOSAL_UNAPPROVED');
    expect(row.acceptance_ids.split('|').sort()).toEqual([
      'BP-COUNTRY-PROFILE-EVIDENCE-AC-001',
      'BP-COUNTRY-PROFILE-EVIDENCE-AC-002',
    ]);
    for (let n = 1; n <= 12; n += 1) {
      expect(row[`BP_GLOBAL_AC_${String(n).padStart(3, '0')}`]).toBe('PENDING');
    }
    expect([...boundTaskIds()].sort()).toHaveLength(5);
  });

  it('keeps its global acceptance cells visibly unmet (PENDING), never marked satisfied', () => {
    const row = registerRow();
    for (let n = 1; n <= 12; n += 1) {
      expect(row[`BP_GLOBAL_AC_${String(n).padStart(3, '0')}`]).toBe('PENDING');
    }
  });

  it('keeps the D1..D5 graph tasks bound to the requirement', () => {
    expect([...boundTaskIds()].sort()).toEqual([
      'PRODUCT-D1-BPA-OFFLINE-RECOVERY',
      'PRODUCT-D2-BPA-OFFLINE-RECOVERY',
      'PRODUCT-D3-BPA-OFFLINE-RECOVERY',
      'PRODUCT-D4-BPA-OFFLINE-RECOVERY',
      'PRODUCT-D5-BPA-OFFLINE-RECOVERY',
    ]);
  });
});
