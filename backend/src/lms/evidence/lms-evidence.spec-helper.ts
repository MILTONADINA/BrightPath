import { asPrisma, asTx } from '../../common/testing/prisma-double.spec-helper';
import type {
  EvidenceActor,
  EvidenceCommand,
  EvidenceTx,
  LmsEvidenceAuthority,
} from './lms-evidence-contract';
import { LmsEvidenceWriter } from './lms-evidence-write.helper';

type Row = Record<string, unknown>;
export const actor: EvidenceActor = {
  tenantId: 't1',
  personId: 'approver',
  organizationIds: ['s1'],
};
export const intent = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const command: EvidenceCommand = {
  organizationId: 's1',
  intentId: intent(1),
  baseVersion: 0,
  preparedBy: 'author',
  reason: 'Institution review',
  evidenceRef: 'evidence-1',
};

export function fixture() {
  const tables: Record<string, Row[]> = {
    organizations: [
      {
        tenant_id: 't1',
        id: 's1',
        type: 'school',
        is_active: true,
        archived_at: null,
      },
    ],
    profiles: [
      { tenant_id: 't1', id: 'author', status: 'active', archived_at: null },
    ],
    course_offerings: [
      {
        tenant_id: 't1',
        organization_id: 's1',
        course_id: 'course',
        id: 'offering',
        is_active: true,
      },
    ],
    course_units: [
      { tenant_id: 't1', course_id: 'course', id: 'unit', deleted_at: null },
    ],
    course_materials: [
      {
        tenant_id: 't1',
        organization_id: 's1',
        id: 'material',
        material_type: 'audio',
      },
    ],
    lms_discussion_policy_versions: [],
    lms_completion_evidence: [],
    lms_measurement_evidence: [],
    lms_media_representations: [],
    audit_logs: [],
    audit_facts: [],
  };
  const delegates = Object.fromEntries(
    Object.keys(tables).map((name) => [
      name,
      {
        findFirst: jest.fn(
          ({
            where,
            orderBy,
          }: {
            where: Row;
            orderBy?: Record<string, 'asc' | 'desc'>;
          }) => {
            const rows = tables[name].filter((row) =>
              Object.entries(where).every(([k, v]) => row[k] === v),
            );
            if (orderBy) {
              const [field, direction] = Object.entries(orderBy)[0];
              rows.sort(
                (a, b) =>
                  (Number(a[field]) - Number(b[field])) *
                  (direction === 'desc' ? -1 : 1),
              );
            }
            return Promise.resolve(rows[0] ?? null);
          },
        ),
        create: jest.fn(({ data }: { data: Row }) => {
          const row = {
            id: intent(tables[name].length + 1),
            version_no: 1,
            ...data,
          };
          tables[name].push(row);
          return Promise.resolve(row);
        }),
      },
    ]),
  );
  const tx = {
    ...delegates,
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    $queryRaw: jest.fn(() => Promise.resolve([{ now: new Date() }])),
  };
  // The fake serializes transactions and restores all writes when audit fails.
  let tail: Promise<unknown> = Promise.resolve();
  const prisma = {
    $transaction: jest.fn(<T>(work: (tx: EvidenceTx) => Promise<T>) => {
      const run = tail.then(async () => {
        const before = Object.fromEntries(
          Object.entries(tables).map(([name, rows]) => [name, [...rows]]),
        );
        try {
          return await work(asTx(tx));
        } catch (error) {
          Object.assign(tables, before);
          throw error;
        }
      });
      tail = run.catch(() => undefined);
      return run;
    }),
  };
  const authority: jest.Mocked<LmsEvidenceAuthority> = {
    isNamedApprover: jest.fn<
      ReturnType<LmsEvidenceAuthority['isNamedApprover']>,
      Parameters<LmsEvidenceAuthority['isNamedApprover']>
    >(() => Promise.resolve(true)),
    isOperationAdmitted: jest.fn<
      ReturnType<LmsEvidenceAuthority['isOperationAdmitted']>,
      Parameters<LmsEvidenceAuthority['isOperationAdmitted']>
    >(() => Promise.resolve(true)),
  };
  return {
    tables,
    delegates,
    tx,
    prisma,
    authority,
    writer: new LmsEvidenceWriter(asPrisma(prisma), authority),
  };
}
