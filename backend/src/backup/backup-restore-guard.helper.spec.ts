import { readFileSync } from 'fs';
import { join } from 'path';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CASCADE_DESCENDANTS,
  CLEAR_DIRECTIVE_KEY,
  RAW_CASCADE_DESCENDANTS,
  assertNoCascadeWipe,
  cascadeExposure,
  parseClearDirective,
} from './backup-restore-guard.helper';

/** Flatten a Prisma.Sql (or anything sql-ish) to searchable text. */
const sqlText = (q: unknown): string => {
  if (typeof q === 'string') return q;
  const o = q as { strings?: string[]; sql?: string; text?: string };
  return [
    Array.isArray(o?.strings) ? o.strings.join(' ') : '',
    typeof o?.sql === 'string' ? o.sql : '',
    typeof o?.text === 'string' ? o.text : '',
  ].join(' ');
};
const sqlValues = (q: unknown): unknown[] =>
  ((q as { values?: unknown[] })?.values ?? []) as unknown[];

const RESTORABLE = new Set([
  'departments',
  'academic_years',
  'terms',
  'subjects',
]);

/**
 * Re-derive the transitive `onDelete: Cascade` closure straight from
 * schema.prisma. This is the crux of the finding: the hand-maintained list must
 * never drift from the schema, so a newly added cascading child fails here.
 */
function deriveCascadeClosure(root: string): string[] {
  const schema = readFileSync(
    join(__dirname, '..', '..', 'prisma', 'schema.prisma'),
    'utf8',
  );
  const edges = new Map<string, { child: string; fk: string }[]>();
  let model: string | null = null;
  for (const line of schema.split('\n')) {
    const m = /^model\s+(\w+)\s*\{/.exec(line);
    if (m) {
      model = m[1];
      continue;
    }
    if (line.startsWith('}')) {
      model = null;
      continue;
    }
    if (!model || !line.includes('@relation(') || !line.includes('fields:')) {
      continue;
    }
    if (!/onDelete:\s*Cascade/.test(line)) continue;
    const parts = line.trim().split(/\s+/);
    const parent = parts[1].replace(/[?[\]]/g, '');
    const fk = /fields:\s*\[([^\]]+)\]/.exec(line)?.[1] ?? '';
    if (!edges.has(parent)) edges.set(parent, []);
    edges.get(parent)!.push({ child: model, fk });
  }
  const seen = new Set<string>();
  const found = new Set<string>();
  const walk = (parent: string): void => {
    for (const { child, fk } of edges.get(parent) ?? []) {
      const key = `${parent}->${child}.${fk}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.add(child);
      walk(child);
    }
  };
  walk(root);
  return [...found].sort();
}

describe('backup-restore-guard.helper', () => {
  describe('CASCADE_DESCENDANTS', () => {
    it('names only real Prisma models (no invented table)', () => {
      const models = new Set(Prisma.dmmf.datamodel.models.map((m) => m.name));
      expect(Object.keys(CASCADE_DESCENDANTS).length).toBeGreaterThan(0);
      for (const [parent, children] of Object.entries(CASCADE_DESCENDANTS)) {
        expect(models.has(parent)).toBe(true);
        for (const child of children) expect(models.has(child)).toBe(true);
      }
    });

    // SUPERSET, not equality. schema.prisma is the DESIRED state; this guard
    // protects the LIVE database, and 42 migrations are currently unapplied. A
    // child the schema calls Restrict but production still cascades MUST stay
    // covered. Over-coverage only blocks a restore; under-coverage destroys
    // data, so the asymmetry decides the direction of this assertion.
    it.each(['academic_years', 'terms', 'subjects', 'departments'])(
      'covers at least the transitive Cascade closure derived from schema.prisma (%s)',
      (root) => {
        const guarded = new Set(CASCADE_DESCENDANTS[root]);
        expect(guarded.size).toBeGreaterThan(0);
        for (const child of deriveCascadeClosure(root)) {
          expect([...guarded]).toContain(child);
        }
      },
    );

    it('guards student_pathway_selections, which the closure walk CANNOT see', () => {
      // baseline.sql:13275 — student_pathway_selections_academic_year_id_fkey
      // ... ON DELETE CASCADE. But model student_pathway_selections declares
      // every field as a bare @db.Uuid with NO @relation, so the schema-derived
      // closure used by the superset assertion above can never emit it: that
      // assertion passes VACUOUSLY for this table. Written by
      // institution-jss-pathway.service.ts, so a departments/academic_years
      // restore would silently erase every JSS pathway selection.
      expect(CASCADE_DESCENDANTS.academic_years).toContain(
        'student_pathway_selections',
      );
    });

    it('keeps assignment_submissions guarded while w006 is unapplied', () => {
      // 20260816120000_w006_race_proof_delete_guards.sql flips
      // assignment_submissions_assignment_id_fkey to RESTRICT, but the applied
      // ledger stops at 20260726140338 — production still CASCADEs. Dropping
      // this entry (which a schema-equality assertion invited) would let a
      // restore silently erase students' submitted coursework.
      expect(CASCADE_DESCENDANTS.academic_years).toContain(
        'assignment_submissions',
      );
      expect(CASCADE_DESCENDANTS.subjects).toContain('assignment_submissions');
    });

    it('covers far more than the 4 tables the old guard counted', () => {
      // The pre-fix guard counted grades/invoices/student_enrollments/
      // fee_structures only. These were silently cascade-wiped.
      for (const table of [
        'timetables',
        'timetable_entries',
        'class_subjects',
        'course_materials',
        'lms_assignments',
        'exam_seating',
        'invoice_items',
      ]) {
        const anyParent = Object.values(CASCADE_DESCENDANTS).some((c) =>
          c.includes(table),
        );
        expect(anyParent).toBe(true);
      }
    });
  });

  // ── F0646: the DMMF-derived closure is blind to raw-SQL live tables ──
  describe('RAW_CASCADE_DESCENDANTS', () => {
    // The backend test image mounts backend/ only, so the live constraint
    // contract (supabase/migrations/20260117000000_baseline.sql) is not
    // readable here. What IS readable — and what proves these tables are live
    // and reachable rather than dead schema — is the raw-SQL writer.
    // Feature 67/68 moved the legacy forum writes out of lms-forums.service.ts
    // into these helpers (forum create, the legacy-post bridge and the legacy
    // contribution adapter); together they are the live raw writer.
    const forumsWriter = [
      'lms-forum-create.helper.ts',
      'lms-forums-legacy-bridge.helper.ts',
      'lms-discussion-legacy-contribution.adapter.ts',
    ]
      .map((f) => readFileSync(join(__dirname, '..', 'lms', f), 'utf8'))
      .join('\n');
    // Raw tables the writer also inserts into that a subjects/academic_years
    // restore can NEVER cascade-erase: their only parent link is ON DELETE
    // RESTRICT, so such a restore fails rather than silently deleting them.
    //   lms_forum_transitions.forum_id -> discussion_forums ON DELETE RESTRICT
    //   (supabase/migrations/20261110124357_68_lms_forum_lifecycle.sql)
    const RESTRICT_ANCHORED = new Set(['lms_forum_transitions']);

    it('lists only tables Prisma genuinely cannot see', () => {
      const models = new Set(Prisma.dmmf.datamodel.models.map((m) => m.name));
      const listed = Object.values(RAW_CASCADE_DESCENDANTS).flat();
      expect(listed.length).toBeGreaterThan(0);
      for (const table of listed) {
        // The whole point: a Prisma model would already be covered by
        // CASCADE_DESCENDANTS, and putting it here would hide it from the
        // dmmf assertions above.
        expect(models.has(table)).toBe(false);
      }
    });

    it('covers every raw table the live LMS forums writer inserts into', () => {
      // POST /lms/forums and POST /lms/forums/:forumId/posts write these two
      // tables through $queryRaw. Both hang off subjects (and, via classes, off
      // academic_years) with ON DELETE CASCADE, so a restore of either parent
      // erases them. Tying the guard list to the writer means a new raw LMS
      // table cannot be added without this failing.
      const written = [...forumsWriter.matchAll(/INSERT INTO\s+(\w+)/g)].map(
        (m) => m[1],
      );
      expect(written).toEqual(
        expect.arrayContaining(['discussion_forums', 'forum_posts']),
      );
      for (const table of written) {
        if (RESTRICT_ANCHORED.has(table)) continue;
        expect(RAW_CASCADE_DESCENDANTS.subjects).toContain(table);
        expect(RAW_CASCADE_DESCENDANTS.academic_years).toContain(table);
      }
    });
  });

  describe('cascadeExposure', () => {
    it('REGRESSION: exposes the LIVE cascade children schema.prisma omits', async () => {
      // The two hand-written maps were derived from schema.prisma — the DESIRED
      // schema, with 42 migrations unapplied — so eleven live ON DELETE CASCADE
      // children of terms/subjects/academic_years were missing. A missing table
      // is not merely uncounted: cascadeExposure skips it, so it never reaches
      // `unverifiable` either, defeating this file's FAILS-CLOSED contract.
      // student_report_cards and term_grade_summaries — a pupil's marks — were
      // among them.
      const exposed = cascadeExposure(['terms'], new Set());
      expect(exposed).toContain('student_report_cards');
      expect(exposed).toContain('term_grade_summaries');
    });

    it('exposes the model-less cascade children of subjects too', async () => {
      const exposed = cascadeExposure(['subjects'], new Set());
      for (const table of [
        'class_subject_teachers',
        'online_quizzes',
        'practical_assessments',
        'staff_class_assignments',
      ]) {
        expect(exposed).toContain(table);
      }
    });

    it('excludes tables the same restore re-creates or clears', () => {
      const exposed = cascadeExposure(['academic_years'], new Set(['terms']));
      expect(exposed).not.toContain('terms');
      expect(exposed).toContain('grades');
    });

    it('scopes exposure to the parents actually being deleted', () => {
      // subjects cascades; academic_years cascades far more. Deleting only
      // subjects must not report academic_years-only children as exposed.
      const exposed = cascadeExposure(['subjects'], new Set(['subjects']));
      expect(exposed).toContain('class_subjects');
      expect(exposed).not.toContain('attendance_records');
    });

    // departments children are LIVE CASCADE (baseline.sql:11508/12009/13044).
    // schema.prisma declares Restrict, but that comes from the UNAPPLIED
    // migration 20260817011500, and this guard protects the live database. An
    // earlier version of this test asserted the exposure was EMPTY, which
    // blessed a real data-loss hole.
    it('reports the live cascade exposure for departments', () => {
      const exposed = cascadeExposure(
        ['departments'],
        new Set(['departments']),
      );
      expect(exposed).toEqual(
        expect.arrayContaining([
          'department_delegations',
          'hod_assignments',
          'staff_departments',
        ]),
      );
    });

    // F0646 regression: pre-fix this list came from schema.prisma only, so the
    // raw-SQL forum tables were invisible and their rows were cascade-erased.
    it('R-F0646: exposes the raw-SQL forum tables a subjects restore erases', () => {
      const exposed = cascadeExposure(['subjects'], new Set(['subjects']));
      expect(exposed).toContain('discussion_forums');
      expect(exposed).toContain('forum_posts');
    });

    it('R-F0646: exposes the raw-SQL forum tables an academic_years restore erases', () => {
      const exposed = cascadeExposure(
        ['academic_years'],
        new Set(['academic_years']),
      );
      expect(exposed).toContain('discussion_forums');
    });

    it('does not attribute forum exposure to parents that cannot reach it', () => {
      // terms and departments have no cascade path to discussion_forums;
      // claiming one would block restores that destroy nothing.
      expect(cascadeExposure(['terms'], new Set(['terms']))).not.toContain(
        'discussion_forums',
      );
      expect(
        cascadeExposure(['departments'], new Set(['departments'])),
      ).not.toContain('discussion_forums');
    });
  });

  describe('assertNoCascadeWipe', () => {
    /**
     * A client shaped like the real one: Prisma delegates for every MODELLED
     * cascade child, and $queryRaw for the raw-SQL ones (which have no
     * delegate, exactly as in production).
     */
    const clientFor = (
      counts: Record<string, number>,
      opts: { raw?: boolean } = {},
    ) => {
      const client: Record<string, unknown> = {};
      for (const children of Object.values(CASCADE_DESCENDANTS)) {
        for (const t of children) {
          client[t] = { count: jest.fn().mockResolvedValue(counts[t] ?? 0) };
        }
      }
      if (opts.raw !== false) {
        client.$queryRaw = jest.fn((q: unknown) => {
          const table = /FROM\s+public\.(\w+)/.exec(sqlText(q))?.[1] ?? '';
          return Promise.resolve([{ count: BigInt(counts[table] ?? 0) }]);
        });
      }
      return client as Record<string, any>;
    };

    it('aborts on a cascading child the old guard never counted', async () => {
      const client = clientFor({ class_subjects: 4 });
      await expect(
        assertNoCascadeWipe(client, 't1', ['subjects'], new Set(['subjects'])),
      ).rejects.toThrow(/4 class_subjects/);
    });

    it('scopes every count by tenant_id', async () => {
      const client = clientFor({});
      await assertNoCascadeWipe(
        client,
        't1',
        ['subjects'],
        new Set(['subjects']),
      );
      expect(client.class_subjects.count).toHaveBeenCalledWith({
        where: { tenant_id: 't1' },
      });
    });

    // ── F0646 ──
    it('R-F0646: aborts a subjects restore that would cascade-erase live forums', async () => {
      // discussion_forums has NO Prisma delegate — pre-fix it was neither
      // exposed nor counted, and PostgreSQL erased the forum and every post.
      const client = clientFor({ discussion_forums: 2 });
      await expect(
        assertNoCascadeWipe(client, 't1', ['subjects'], new Set(['subjects'])),
      ).rejects.toThrow(/2 discussion_forums/);
    });

    it('R-F0646: counts raw descendants scoped to the caller tenant', async () => {
      const client = clientFor({});
      await assertNoCascadeWipe(
        client,
        'tenant-under-test',
        ['subjects'],
        new Set(['subjects']),
      );
      const calls = client.$queryRaw.mock.calls.filter((c: unknown[]) =>
        /FROM\s+public\.discussion_forums/.test(sqlText(c[0])),
      );
      expect(calls.length).toBeGreaterThan(0);
      expect(sqlText(calls[0][0])).toMatch(/tenant_id/);
      // Tagged fixture: a wrong-tenant value could not coincidentally pass.
      expect(sqlValues(calls[0][0])).toContain('tenant-under-test');
    });

    it('R-F0646: fails closed when a descendant cannot be counted at all', async () => {
      // No delegates and no raw access: "could not look" must not read as
      // "no rows". Pre-fix this returned {unchecked} and the caller logged a
      // warning and deleted anyway.
      await expect(
        assertNoCascadeWipe({}, 't1', ['subjects'], new Set(['subjects'])),
      ).rejects.toThrow(/could not verify/);
    });

    it('R-F0646: fails closed when the raw count itself errors', async () => {
      const client = clientFor({});
      client.$queryRaw = jest.fn(() => Promise.reject(new Error('no table')));
      await expect(
        assertNoCascadeWipe(client, 't1', ['subjects'], new Set(['subjects'])),
      ).rejects.toThrow(/could not verify.*discussion_forums/s);
    });

    it('R-F0646: fails closed when the raw count returns no usable row', async () => {
      const client = clientFor({});
      client.$queryRaw = jest.fn(() => Promise.resolve([]));
      await expect(
        assertNoCascadeWipe(client, 't1', ['subjects'], new Set(['subjects'])),
      ).rejects.toThrow(/could not verify/);
    });

    it('R-F0646: fails closed when the raw count is not a row set at all', async () => {
      const client = clientFor({});
      client.$queryRaw = jest.fn(() => Promise.resolve({ count: 0 }));
      await expect(
        assertNoCascadeWipe(client, 't1', ['subjects'], new Set(['subjects'])),
      ).rejects.toThrow(/could not verify/);
    });

    it('R-F0646: fails closed when the raw count is not a number', async () => {
      const client = clientFor({});
      client.$queryRaw = jest.fn(() => Promise.resolve([{ count: 'many' }]));
      await expect(
        assertNoCascadeWipe(client, 't1', ['subjects'], new Set(['subjects'])),
      ).rejects.toThrow(/could not verify/);
    });

    // ── preservation ──
    it('P-empty-tenant: a genuinely empty tenant still restores', async () => {
      const client = clientFor({});
      await expect(
        assertNoCascadeWipe(client, 't1', ['subjects'], new Set(['subjects'])),
      ).resolves.toBeUndefined();
      expect(client.$queryRaw).toHaveBeenCalled();
    });

    it('P-no-exposure: a departments restore needs no raw check at all', async () => {
      const client = clientFor({ discussion_forums: 9 });
      await expect(
        assertNoCascadeWipe(
          client,
          't1',
          ['departments'],
          new Set(['departments']),
        ),
      ).resolves.toBeUndefined();
      expect(client.$queryRaw).not.toHaveBeenCalled();
    });

    it('P-handled: a raw descendant the restore re-creates is not counted', async () => {
      const client = clientFor({ discussion_forums: 3 });
      await expect(
        assertNoCascadeWipe(
          client,
          't1',
          ['subjects'],
          new Set(['subjects', 'discussion_forums', 'forum_posts']),
        ),
      ).resolves.toBeUndefined();
    });
  });

  describe('parseClearDirective', () => {
    it('returns an empty set when absent', () => {
      expect(parseClearDirective({}, RESTORABLE).size).toBe(0);
    });

    it('parses an explicit clear', () => {
      const out = parseClearDirective(
        { [CLEAR_DIRECTIVE_KEY]: [{ table: 'subjects' }] },
        RESTORABLE,
      );
      expect([...out]).toEqual(['subjects']);
    });

    it('rejects a non-array directive', () => {
      expect(() =>
        parseClearDirective({ [CLEAR_DIRECTIVE_KEY]: 'subjects' }, RESTORABLE),
      ).toThrow(BadRequestException);
    });

    it('rejects clearing a table the restore does not own', () => {
      expect(() =>
        parseClearDirective(
          { [CLEAR_DIRECTIVE_KEY]: [{ table: 'students' }] },
          RESTORABLE,
        ),
      ).toThrow(/may only clear restorable tables/);
    });

    it('rejects a malformed entry', () => {
      expect(() =>
        parseClearDirective({ [CLEAR_DIRECTIVE_KEY]: [null] }, RESTORABLE),
      ).toThrow(BadRequestException);
    });
  });
});
