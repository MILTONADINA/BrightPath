import { readFileSync } from 'fs';
import { join } from 'path';
import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CASCADE_DESCENDANTS,
  CLEAR_DIRECTIVE_KEY,
  assertNoCascadeWipe,
  cascadeExposure,
  parseClearDirective,
} from './backup-restore-guard.helper';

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
        for (const child of deriveCascadeClosure(root)) {
          expect([...guarded]).toContain(child);
        }
      },
    );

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

  describe('cascadeExposure', () => {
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

    // departments is deliberately EMPTY: every department child is now
    // onDelete: Restrict, so deleting a department with delegations, HOD
    // assignments or staff memberships fails loudly instead of wiping them.
    it('reports no cascade exposure for a Restrict-protected parent', () => {
      expect(
        cascadeExposure(['departments'], new Set(['departments'])),
      ).toEqual([]);
    });
  });

  describe('assertNoCascadeWipe', () => {
    const clientFor = (counts: Record<string, number>) => {
      const client: Record<string, { count: jest.Mock }> = {};
      for (const children of Object.values(CASCADE_DESCENDANTS)) {
        for (const t of children) {
          client[t] = { count: jest.fn().mockResolvedValue(counts[t] ?? 0) };
        }
      }
      return client;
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

    it('reports tables it could not check instead of assuming empty', async () => {
      const res = await assertNoCascadeWipe(
        {},
        't1',
        ['subjects'],
        new Set(['subjects']),
      );
      // An absent delegate must be reported, never silently treated as zero —
      // "no rows found" and "could not look" are different answers.
      expect(res.unchecked).toContain('class_subjects');
      expect(res.unchecked.length).toBeGreaterThan(0);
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
