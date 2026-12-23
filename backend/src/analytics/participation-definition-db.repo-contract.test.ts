/**
 * Feature 63 FR-020: what the database itself refuses, proven on the whole
 * migration chain replayed into an in-process PostgreSQL.
 */
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import {
  startLifecycleDatabase,
  type LifecycleDatabase,
} from '../locale-policy/locale-policy-pglite.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import { ParticipationDefinitionPrismaStore } from './participation-definition-prisma.store';

jest.setTimeout(300_000);

describe('FR-020 participation definition database rules', () => {
  let db: LifecycleDatabase;

  beforeAll(async () => {
    db = await startLifecycleDatabase();
  });

  afterAll(async () => {
    await db.stop();
  });

  type School = { tenantId: string; organizationId: string };

  /** The SQL that inserts one definition row of a school. */
  function definition(school: School, id: string, approved = true) {
    return `INSERT INTO public.participation_indicator_definitions
      (id, tenant_id, organization_id, code, version_no, inputs, window_days,
       formula_ref, permitted_use, approved_by, effective_from)
      VALUES ('${id}', '${school.tenantId}', '${school.organizationId}',
        'code-${id}', 1, '["materials_opened"]'::jsonb, 7, 'raw_count_sum',
        'school review', ${approved ? `'${randomUUID()}'` : 'NULL'}, now())`;
  }

  /** The SQL that inserts one draft of a school on a chosen base. */
  function draft(school: School, id: string, base: string | null) {
    return `INSERT INTO public.participation_definition_drafts
      (id, tenant_id, organization_id, intent_id, created_by, code, inputs,
       window_days, formula_ref, permitted_use, effective_from,
       base_definition_id, reason, evidence_ref, evidence_provenance)
      VALUES ('${id}', '${school.tenantId}', '${school.organizationId}',
        '${randomUUID()}', '${randomUUID()}', 'count',
        ARRAY['materials_opened'], 7, 'raw_count_sum', 'school review',
        now(), ${base ? `'${base}'` : 'NULL'}, 'r', 'e', 'p')`;
  }

  function publication(school: School, id: string) {
    return `INSERT INTO public.participation_definition_publications
      (id, tenant_id, organization_id, intent_id, created_by, approved_by,
       approved_at, reason, evidence_ref, evidence_provenance)
      VALUES ('${id}', '${school.tenantId}', '${school.organizationId}',
        '${randomUUID()}', '${randomUUID()}', '${randomUUID()}', now(),
        'r', 'e', 'p')`;
  }

  /** Two schools of one tenant; the first one owns an approved definition. */
  async function twoSchools() {
    const home = await db.seedSchool();
    const sibling = await db.seedSchool(home.tenantId);
    const published = randomUUID();
    expect(await db.refusal(definition(home, published))).toBe('accepted');
    return { home, sibling, published };
  }

  it('replays every committed migration', () => {
    expect(db.failures).toEqual([]);
  });

  // The draft store over the replayed chain: inputs is a list of input codes.
  describe('the input codes of a draft', () => {
    async function storeFor() {
      const school = await db.seedSchool();
      // The audit fact of a stored draft references its author.
      const author = randomUUID();
      await db.seedPeople([author]);
      const module = await Test.createTestingModule({
        providers: [
          ParticipationDefinitionPrismaStore,
          { provide: PrismaService, useValue: db.prisma },
        ],
      }).compile();
      const draftOf = (inputs: string[]) => ({
        intentId: randomUUID(),
        createdBy: author,
        code: 'count',
        inputs,
        windowDays: 7,
        formulaRef: 'raw_count_sum',
        permittedUse: 'school review',
        effectiveFrom: new Date('2027-01-01T00:00:00Z'),
        effectiveTo: null,
        baseDefinitionId: null,
        reason: 'r',
        evidenceRef: 'e',
        evidenceProvenance: 'p',
      });
      return {
        school,
        draftOf,
        store: module.get(ParticipationDefinitionPrismaStore),
      };
    }

    const stored = (school: School) =>
      db.sql(
        `SELECT id FROM public.participation_definition_drafts WHERE tenant_id = '${school.tenantId}'`,
      );

    it('writes a list of codes into a text[] column and reads it back', async () => {
      const { school, store, draftOf } = await storeFor();
      const inputs = ['materials_opened', 'forum_posts'];
      const { draftId } = await store.createDraft(school, draftOf(inputs));
      expect((await store.findDraft(school, draftId))?.inputs).toEqual(inputs);
      expect(
        await db.sql(
          `SELECT pg_typeof(inputs)::text AS type, inputs FROM public.participation_definition_drafts WHERE id = '${draftId}'`,
        ),
      ).toEqual([{ type: 'text[]', inputs }]);
    });

    it('refuses a value that is not a list, in the column itself', async () => {
      const school = await db.seedSchool();
      const insert = (value: string) =>
        draft(school, randomUUID(), null).replace(
          "ARRAY['materials_opened']",
          value,
        );
      expect(await db.refusal(insert("'materials_opened'"))).toContain(
        'malformed array literal',
      );
      expect(await db.refusal(insert(`'"materials_opened"'::jsonb`))).toContain(
        'is of type text[]',
      );
      expect(
        await db.refusal(insert("ARRAY['materials_opened', NULL]")),
      ).toContain('participation_definition_drafts_inputs_check');
      expect(await stored(school)).toEqual([]);
    });

    it.each([
      ['an unknown code', ['materials_opened', 'private_messages']],
      ['an empty list', []],
    ])('refuses %s in the store, with no row', async (_name, inputs) => {
      const { school, store, draftOf } = await storeFor();
      await expect(
        store.createDraft(school, draftOf(inputs)),
      ).rejects.toMatchObject({
        response: { code: 'INDICATOR_INPUT_NOT_PERMITTED' },
      });
      expect(await stored(school)).toEqual([]);
    });
  });

  it('refuses another school definition as a correction base or as a publication', async () => {
    const { home, sibling, published } = await twoSchools();
    expect(await db.refusal(draft(sibling, randomUUID(), published))).toContain(
      'participation_definition_drafts_base_school',
    );
    // A draft of the sibling school that carries the home definition's id.
    expect(await db.refusal(draft(sibling, published, null))).toBe('accepted');
    expect(await db.refusal(publication(sibling, published))).toContain(
      'participation_definition_publications_definition_school',
    );
    // The school's own definition is a valid base.
    expect(await db.refusal(draft(home, randomUUID(), published))).toBe(
      'accepted',
    );
  });

  it('refuses an update, delete or truncate of an approved definition', async () => {
    const { published } = await twoSchools();
    const where = `WHERE id = '${published}'`;
    const table = 'public.participation_indicator_definitions';
    for (const statement of [
      `UPDATE ${table} SET permitted_use = 'something else' ${where}`,
      `UPDATE ${table} SET approved_by = NULL ${where}`,
      `DELETE FROM ${table} ${where}`,
      `TRUNCATE ${table} CASCADE`,
    ]) {
      expect(await db.refusal(statement)).toContain(
        'INDICATOR.DEFINITION.HISTORY_IMMUTABLE',
      );
    }
    expect(await db.sql(`SELECT permitted_use FROM ${table} ${where}`)).toEqual(
      [{ permitted_use: 'school review' }],
    );
  });

  it('leaves an unapproved definition editable and lets a removed tenant rows go', async () => {
    const school = await db.seedSchool();
    const [unapproved, approved] = [randomUUID(), randomUUID()];
    expect(await db.refusal(definition(school, unapproved, false))).toBe(
      'accepted',
    );
    const table = 'public.participation_indicator_definitions';
    expect(
      await db.refusal(
        `UPDATE ${table} SET permitted_use = 'x' WHERE id = '${unapproved}'`,
      ),
    ).toBe('accepted');
    expect(
      await db.refusal(`DELETE FROM ${table} WHERE id = '${unapproved}'`),
    ).toBe('accepted');
    expect(await db.refusal(definition(school, approved))).toBe('accepted');
    // Removing a tenant through its cascade is already refused on this chain
    // (finance_materialization_generations), so the exception is exercised as
    // the cascade meets it: the tenant row is gone, then its rows are removed.
    await db.sql('SET session_replication_role = replica');
    await db.sql('DELETE FROM public.tenants WHERE id = $1', [school.tenantId]);
    await db.sql('SET session_replication_role = DEFAULT');
    expect(
      await db.refusal(`DELETE FROM ${table} WHERE id = '${approved}'`),
    ).toBe('accepted');
    expect(
      await db.sql(`SELECT id FROM ${table} WHERE id = '${approved}'`),
    ).toEqual([]);
  });

  // A draft has no key to tenants and no cascade, so a removal is stopped by
  // its school key and never reaches the history trigger.
  it('keeps a draft through a removal, refused by name and not by the history trigger', async () => {
    const school = await db.seedSchool();
    expect(await db.refusal(draft(school, randomUUID(), null))).toBe(
      'accepted',
    );
    expect(
      await db.refusal(
        `DELETE FROM public.organizations WHERE id = '${school.organizationId}'`,
      ),
    ).toContain('participation_definition_drafts_leaf');
    const removal = await db.refusal(
      `DELETE FROM public.tenants WHERE id = '${school.tenantId}'`,
    );
    expect(removal).not.toBe('accepted');
    expect(removal).not.toContain('HISTORY_IMMUTABLE');
  });
});
