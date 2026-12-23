import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import {
  OTHER,
  PERSON,
  SCHOOL,
  TENANT,
} from '../approver-grants/approver-grants.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import {
  APPLICATION,
  publication,
  schoolWorld,
} from './admissions-named-publication.spec-helper';
import {
  dependent,
  NOT_CONFIGURED,
  type World,
} from './admissions-dependent.spec-helper';
import { command } from './admissions-policy-publication.spec-helper';
import type { PublicationKind } from './admissions-policy-publication-input.helper';
import { loadOpenRequest } from './admissions-evidence-item-helper';
import { assertCurrentBasis } from './admissions-decision-helper';
import { inForce } from './admissions-effective-window.helper';

// FR-025: the highest published version drives a dependent operation only inside
// its effective window, and no earlier version takes its place.

const KINDS: PublicationKind[] = [
  'EVIDENCE_CRITERIA',
  'OFFER_TERMS',
  'EXPIRY',
  'CAPACITY',
];
const LONG_AGO = new Date('2001-01-01T00:00:00.000Z');
const LATER_THAT_DAY = new Date('2001-01-02T00:00:00.000Z');
const FAR_AHEAD = new Date('2099-01-01T00:00:00.000Z');
const NOT_STARTED = { effective_from: FAR_AHEAD, effective_to: null };
const ENDED = { effective_from: LONG_AGO, effective_to: LATER_THAT_DAY };
const INSIDE = { effective_from: LONG_AGO, effective_to: FAR_AHEAD };

beforeEach(() => {
  jest.spyOn(Logger, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

/** A stored version of this kind's store, as published rows look. */
function version(
  kind: PublicationKind,
  number: number,
  window: Record<string, unknown>,
) {
  const capacity = command('CAPACITY');
  if (capacity.kind !== 'CAPACITY') throw new Error('fixture kind');
  return {
    id: randomUUID(),
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version: number,
    policy_kind: kind,
    deadline_policy_ref: 'deadline-1',
    allowed_evidence_purposes: ['eligibility'],
    terms_version: kind === 'OFFER_TERMS' ? 'terms-1' : null,
    programme_id: capacity.programme_id,
    period_id: capacity.period_id,
    capacity: 3,
    ...window,
  };
}

function store(w: World, kind: PublicationKind) {
  if (kind === 'EXPIRY') return w.tables.admission_expiry_policy_versions;
  if (kind === 'CAPACITY') return w.tables.admission_capacity_versions;
  return w.tables.admission_policy_versions;
}

async function holding(
  kind: PublicationKind,
  ...windows: Record<string, unknown>[]
) {
  const w = await schoolWorld();
  windows.forEach((window, index) =>
    store(w, kind).push(version(kind, index + 1, window)),
  );
  return w;
}

const written = (w: World) =>
  w.tables.admission_evidence_requests.length +
  w.tables.admission_capacity_reservations.length +
  w.tables.admission_offers.filter((offer) => offer.terms_version).length;

describe.each(KINDS)('%s effective window', (kind) => {
  const refused = { code: NOT_CONFIGURED[kind] };

  it.each([
    ['has not started', NOT_STARTED],
    ['has ended', ENDED],
  ])('drives nothing when the only version %s', async (_name, window) => {
    const w = await holding(kind, window);
    await expect(dependent(kind, w)).rejects.toMatchObject(refused);
    expect(written(w)).toBe(0);
  });

  it('does not revive an earlier version when the highest has ended', async () => {
    const w = await holding(kind, INSIDE, ENDED);
    await expect(dependent(kind, w)).rejects.toMatchObject(refused);
  });

  it.each([
    ['inside its window', INSIDE],
    ['recorded without a window', {}],
  ])('drives the operation when the version is %s', async (_name, window) => {
    const w = await holding(kind, window);
    await expect(dependent(kind, w)).resolves.toBeDefined();
  });
});

describe('the window is half open', () => {
  const version = { effective_from: LONG_AGO, effective_to: LATER_THAT_DAY };

  it('includes the instant it starts', () => {
    expect(inForce(version, LONG_AGO)).toBe(version);
  });

  it('excludes the instant it ends', () => {
    expect(inForce(version, LATER_THAT_DAY)).toBeNull();
  });
});

describe('the other readers of a published version', () => {
  const at = {
    tenantId: TENANT,
    organizationId: SCHOOL,
    applicationId: APPLICATION,
  };
  const found = <T>(row: T) => ({ findFirst: () => Promise.resolve(row) });

  it.each([
    ['has not started', NOT_STARTED],
    ['has ended', ENDED],
  ])(
    'refuses an evidence response when the criteria version %s',
    async (_name, window) => {
      const reader = asPrisma({
        admission_applications: found({ id: APPLICATION, state: 'SUBMITTED' }),
        admission_evidence_requests: found({
          id: 'request-1',
          purpose: 'eligibility',
        }),
        admission_policy_versions: found(
          version('EVIDENCE_CRITERIA', 1, window),
        ),
      });
      await expect(
        loadOpenRequest(reader, at, 'request-1'),
      ).rejects.toMatchObject({
        code: ErrorCode.ADMISSIONS_POLICY_NOT_CONFIGURED,
      });
    },
  );

  it.each([
    ['capacity', ENDED, {}, ErrorCode.ADMISSIONS_DECISION_STALE_CAPACITY],
    ['policy', {}, ENDED, ErrorCode.ADMISSIONS_DECISION_STALE_POLICY],
  ])(
    'calls a decision basis stale when its %s version has ended',
    async (_name, capacityWindow, policyWindow, code) => {
      const capacity = version('CAPACITY', 1, capacityWindow);
      const policy = version('OFFER_TERMS', 1, policyWindow);
      const tx = asTx({
        admission_capacity_versions: found(capacity),
        admission_policy_versions: found(policy),
      });
      await expect(
        assertCurrentBasis(tx, at, {
          application_version: 1,
          capacity_version_id: capacity.id,
          policy_version_id: policy.id,
        }),
      ).rejects.toMatchObject({ code });
    },
  );
});

describe('publication refuses a window that would leave nothing in force', () => {
  async function ready() {
    const w = await schoolWorld();
    const grantId = await w.name(PERSON, 'EXPIRY');
    await w.name(OTHER, 'EXPIRY');
    await (
      await w.as(OTHER)
    ).authorship.record({ ...command('EXPIRY'), intent_id: 'authored-1' });
    const publisher = (await w.as(PERSON)).publisher;
    const publish = (
      window: { effective_from?: string; effective_to?: string | null } = {},
    ) =>
      publisher.publish(
        { tenantId: TENANT, userId: PERSON },
        { ...publication('EXPIRY', grantId), ...window },
      );
    return { w, publish };
  }

  it.each([
    ['starts in the future', { effective_from: '2099-01-01T00:00:00.000Z' }],
    [
      'has already ended',
      {
        effective_from: '2001-01-01T00:00:00.000Z',
        effective_to: '2001-01-02T00:00:00.000Z',
      },
    ],
  ])('refuses a publication that %s', async (_name, window) => {
    const { w, publish } = await ready();
    await expect(publish(window)).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_INVALID,
    });
    expect(w.published()).toBe(0);
  });

  it('still replays a publication whose window has since ended', async () => {
    const { w, publish } = await ready();
    const window = { effective_to: '2026-12-22T11:00:00.000Z' };
    const first = await publish(window);
    w.approvers.clock.now = new Date('2026-12-22T12:00:00.000Z');
    await expect(publish(window)).resolves.toEqual(first);
  });
});
