import { randomUUID } from 'node:crypto';
import { type Prisma } from '@prisma/client';
import type { world } from '../../approver-grants/approver-grants.spec-helper';

/** Only the access tables. The nomination and membership reads still use the
 * approver store. Real SQL replay is in the migration tests. */
export function accessTables(w: ReturnType<typeof world>) {
  const original = w.db.$queryRaw;
  const drafts = new Map<string, Record<string, unknown>>();
  const published = new Map<string, string>();
  const records: object[] = [];
  const store = {
    findFirst: () => Promise.resolve(null),
    create: ({ data }: { data: object }) => {
      records.push(data);
      return Promise.resolve({ id: randomUUID() });
    },
  };
  const present = (row: object) => ({ findFirst: () => Promise.resolve(row) });
  Object.assign(w.db, {
    students: present({ profile_id: null }),
    course_materials: present({ class_id: 'course' }),
    student_enrollments: present({}),
    lms_capability_profile: present({}),
    lms_material_guardian_grants: store,
    lms_accommodation_partitions: store,
    $queryRaw: (q: Prisma.Sql | TemplateStringsArray) => {
      if (!('text' in q)) {
        const sql = q.join(' ');
        if (sql.includes('FROM public.lms_access_policy_versions'))
          return Promise.resolve([{ id: [...published.values()][0] }]);
        if (sql.includes('FROM public.learner_relationships'))
          return Promise.resolve([{ verified: true, held: false }]);
        return Promise.resolve([]);
      }
      const { text, values } = q;
      if (text.includes('FROM proposed p')) {
        const [
          ,
          ,
          ,
          drafter_id,
          family,
          target_kind,
          state,
          student_id,
          material_id,
          guardian_user_id,
          policy_id,
          publication_version,
          release_profile_version,
          projection,
          content,
        ] = values;
        const id = randomUUID();
        const row = {
          id,
          drafter_id,
          family,
          target_kind,
          state,
          student_id,
          material_id,
          guardian_user_id,
          policy_id,
          publication_version,
          release_profile_version,
          projection,
          content,
          version_no: 1,
          latest: true,
        };
        if (text.includes('INSERT INTO public.lms_access_drafts')) {
          drafts.set(id, row);
          return Promise.resolve([{ id }]);
        }
        return Promise.resolve([row]);
      }
      if (text.includes('SELECT d.*,')) {
        const id = String(values.at(-1));
        return Promise.resolve(
          drafts.has(id)
            ? [{ ...drafts.get(id), published: published.get(id) }]
            : [],
        );
      }
      if (text.includes('INSERT INTO public.lms_')) {
        const id = randomUUID();
        published.set(String(values.at(-1)), id);
        return Promise.resolve([{ id }]);
      }
      if (text.includes(') items')) return Promise.resolve([]);
      return original(q);
    },
  });
  return { records, published, drafts };
}
