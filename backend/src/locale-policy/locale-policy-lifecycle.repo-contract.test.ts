import { randomUUID } from 'node:crypto';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyJurisdictionLifecycleService } from './locale-policy-jurisdiction-lifecycle.service';
import {
  approvers,
  FIRST,
  SECOND,
  STAFF,
} from './locale-policy-legal-hold.scenarios.spec-helper';
import { LocalePolicyLegalHoldService } from './locale-policy-legal-hold.service';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from './locale-policy-pglite.spec-helper';
import {
  APPROVER,
  DRAFTER,
  operators,
  openFence,
} from './locale-policy-variant-lifecycle.scenarios.spec-helper';
import { LocalePolicyVariantLifecycleService } from './locale-policy-variant-lifecycle.service';

jest.setTimeout(600_000);

const RECORD_TABLES = [
  'institution_schema_variants',
  'jurisdiction_profiles',
  'privacy_legal_holds',
];
const intent = () => `intent-${randomUUID()}`;
const EFFECTIVE = '2026-01-01T00:00:00.000Z';

/**
 * Which tables each lifecycle changes, measured: every table of the replayed
 * schema is fingerprinted before and after the real service runs. That no other
 * module writes the record tables is the Semgrep rule of the same clause.
 */
describe('feature 24 lifecycles change only their own tables', () => {
  let db: LifecycleDatabase;
  let prisma: PrismaService;

  beforeAll(async () => {
    db = await startLifecycleDatabase();
    prisma = await prismaStub(db.prisma);
    await db.seedPeople([STAFF, FIRST, SECOND, DRAFTER, APPROVER]);
    await db.sql(`CREATE FUNCTION public.bp_test_contents()
      RETURNS TABLE(name text, digest text) LANGUAGE plpgsql AS $$
      DECLARE r record;
      BEGIN
        FOR r IN SELECT c.relname FROM pg_class c
                   JOIN pg_namespace n ON n.oid = c.relnamespace
                  WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
        LOOP
          name := r.relname;
          EXECUTE format(
            'SELECT md5(coalesce(string_agg(t::text, %L ORDER BY t::text), %L))
               FROM public.%I AS t', '|', '', r.relname) INTO digest;
          RETURN NEXT;
        END LOOP;
      END $$`);
  });
  afterAll(() => db?.stop());

  const contents = async () =>
    new Map(
      (await db.sql('SELECT name, digest FROM public.bp_test_contents()')).map(
        (row) => [String(row.name), String(row.digest)],
      ),
    );
  const changedBy = async (run: () => Promise<unknown>) => {
    const before = await contents();
    await run();
    const after = await contents();
    expect(before.size).toBeGreaterThan(RECORD_TABLES.length);
    return [...after.keys()]
      .filter((name) => after.get(name) !== before.get(name))
      .sort();
  };

  const variant = async () => {
    const service = new LocalePolicyVariantLifecycleService(
      prisma,
      operators,
      openFence,
    );
    return changedBy(async () => {
      const draft = await service.draft(DRAFTER, {
        intent_id: intent(),
        kind: 'curriculum',
        code: `C${randomUUID().slice(0, 8)}`,
        name: 'Example schema',
        version: '1',
        institution_types: ['school'],
        availability: 'admitted',
        effective_from: EFFECTIVE,
        reason: 'synthetic test record',
      });
      await service.publish(APPROVER, draft.id, {
        intent_id: intent(),
        decision_ref: 'DEC-TEST',
      });
    });
  };

  const jurisdiction = async () => {
    const { tenantId } = await db.seedSchool(randomUUID());
    const service = new LocalePolicyJurisdictionLifecycleService(
      prisma,
      operators,
      openFence,
    );
    return changedBy(async () => {
      const draft = await service.draft(DRAFTER, {
        intent_id: intent(),
        tenant_id: tenantId,
        country_code: 'ZZ',
        matrix_version: 'test-1',
        rights_deadline_policy_ref: 'test-matrix#rights',
        retention_policy_ref: 'test-matrix#retention',
        effective_from: EFFECTIVE,
        reason: 'synthetic test record',
      });
      await service.publish(APPROVER, draft.id, {
        intent_id: intent(),
        tenant_id: tenantId,
        decision_ref: 'DEC-TEST',
      });
    });
  };

  const legalHold = async () => {
    const school = await db.seedSchool(randomUUID());
    const actor = (actorId: string) => ({
      tenantId: school.tenantId,
      actorId,
      scope: { tenantWide: false, organizationIds: [school.organizationId] },
    });
    const service = new LocalePolicyLegalHoldService(
      prisma,
      approvers,
      openFence,
    );
    return changedBy(async () => {
      const draft = await service.draft(actor(STAFF), {
        intent_id: intent(),
        organization_id: school.organizationId,
        subject_ref: randomUUID(),
        ground: 'synthetic ground',
        authority: 'synthetic authority',
        reason: 'synthetic test record',
      });
      const hold = await service.publish(
        actor(FIRST),
        draft.id,
        school.organizationId,
        { intent_id: intent() },
      );
      await service.lift(actor(SECOND), hold.id, school.organizationId, {
        intent_id: intent(),
        reason: 'synthetic lift',
        evidence_ref: 'evidence-test',
      });
    });
  };

  it.each([
    [
      'institution_schema_variants',
      variant,
      [
        'control_plane_audit_facts',
        'institution_schema_variant_drafts',
        'institution_schema_variant_publications',
        'institution_schema_variants',
        'locale_policy_control_intents',
      ],
    ],
    [
      'jurisdiction_profiles',
      jurisdiction,
      [
        'control_plane_audit_facts',
        'jurisdiction_profile_drafts',
        'jurisdiction_profile_publications',
        'jurisdiction_profiles',
        'locale_policy_jurisdiction_intents',
      ],
    ],
    [
      'privacy_legal_holds',
      legalHold,
      [
        'audit_logs',
        'locale_policy_effect_intents',
        'privacy_legal_hold_drafts',
        'privacy_legal_hold_lifts',
        'privacy_legal_hold_publications',
        'privacy_legal_holds',
      ],
    ],
  ])(
    '[AC1] the real lifecycle of %s changes its own tables and no other',
    async (record, run, own) => {
      const changed = await run();
      expect(changed).toEqual(own);
      expect(changed.filter((name) => RECORD_TABLES.includes(name))).toEqual([
        record,
      ]);
    },
  );
});
