import { approverOperation } from '../../approver-grants/approver-families';
import {
  OTHER,
  PERSON,
  SCHOOL,
  world,
} from '../../approver-grants/approver-grants.spec-helper';
import type { Row } from '../lms-lifecycle.spec-helper';

export function requestKeys(keys: Map<string, Row>) {
  return {
    create: ({ data }: { data: Row }) => {
      const id = String(data.key);
      if (keys.has(id))
        throw Object.assign(new Error('duplicate'), { code: 'P2002' });
      return Promise.resolve(keys.set(id, data));
    },
    findFirst: ({ where }: { where: Row }) =>
      Promise.resolve(keys.get(String(where.key))),
    update: ({ where, data }: { where: Row; data: Row }) =>
      Promise.resolve(
        keys.set(String(where.key), {
          ...keys.get(String(where.key)),
          ...data,
        }),
      ),
    deleteMany: ({ where }: { where: Row }) =>
      Promise.resolve({ count: Number(keys.delete(String(where.key))) }),
  };
}

export function teachingWorld() {
  const w = world();
  for (const row of w.db.organizations.rows) row.archived_at = null;
  for (const row of w.db.profiles.rows) row.archived_at = null;
  const labels = w.db.user_roles.rows;
  labels.splice(0);
  w.seed({
    role: 'teacher',
    principal_id: OTHER,
    operations: ['BP-TEACHING-001'],
    effective_to: null,
  });
  // Their staff membership is a stored role grant, as hiring writes it.
  w.seed({
    role: 'teacher',
    principal_id: PERSON,
    operations: ['BP-TEACHING-001'],
    effective_to: null,
  });
  w.nominated({
    operations: [approverOperation('lms.offline_quiz_proofs')],
    effective_to: null,
  });
  return w;
}

export const draftBody = {
  schoolId: SCHOOL,
  intentId: 'draft-1',
  baseVersion: 0,
  reason: 'School review',
  evidenceRef: 'evidence-1',
  action: 'record',
  profileId: 'profile-1',
  proofKind: 'anti_replay',
  receiptRef: 'receipt-1',
};
